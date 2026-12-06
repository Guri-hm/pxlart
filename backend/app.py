import json
import os
import secrets
import string
import uuid
from datetime import datetime
from pathlib import Path

import click
from flask import Flask, current_app, jsonify, request
from flask_cors import CORS
from flask_sqlalchemy import SQLAlchemy
from sqlalchemy import CheckConstraint, text
from sqlalchemy.engine import URL
from sqlalchemy.exc import SQLAlchemyError
from werkzeug.exceptions import RequestEntityTooLarge

from pixel import pixelize_image


db = SQLAlchemy()
MAX_NONOGRAM_SIZE = 30
ALLOWED_IMAGE_EXTENSIONS = {"png", "jpg", "jpeg", "gif", "webp", "tif", "tiff", "bmp", "jfif"}


class Nonogram(db.Model):
    __tablename__ = "nonogram"
    __table_args__ = (CheckConstraint("updated_at >= created_at"),)

    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(20))
    answer = db.Column(db.String(20))
    uuid = db.Column(db.String(36))
    code = db.Column(db.String(6))
    strokes = db.Column(db.Text)
    threshold = db.Column(db.Integer)
    view_count = db.Column(db.Integer, default=0)
    created_at = db.Column(db.DateTime, nullable=False, default=datetime.now)
    updated_at = db.Column(db.DateTime, nullable=False, default=datetime.now, onupdate=datetime.now)
    children = db.relationship("Evaluation", cascade="all, delete-orphan")
    delete_flag = db.Column(db.Integer, default=1)


class Evaluation(db.Model):
    __tablename__ = "evaluation"

    id = db.Column(db.Integer, primary_key=True)
    uuid = db.Column(db.String(36))
    value = db.Column(db.Integer)
    parent_id = db.Column(db.Integer, db.ForeignKey("nonogram.id"))


def valid_nonogram(data):
    if not isinstance(data, dict):
        return False
    if not all(isinstance(data.get(key), str) and 1 <= len(data[key]) <= 20 for key in ("title", "answer")):
        return False
    threshold = data.get("threshold")
    if type(threshold) is not int or not 0 <= threshold <= 255:
        return False
    strokes = data.get("strokes")
    if not isinstance(strokes, list) or not 1 <= len(strokes) <= MAX_NONOGRAM_SIZE ** 2:
        return False
    positions = set()
    for stroke in strokes:
        if not isinstance(stroke, dict):
            return False
        col, row, color = stroke.get("c"), stroke.get("r"), stroke.get("color")
        if type(col) is not int or type(row) is not int or not (0 <= col < MAX_NONOGRAM_SIZE and 0 <= row < MAX_NONOGRAM_SIZE):
            return False
        if (col, row) in positions or not isinstance(color, dict):
            return False
        positions.add((col, row))
        if any(type(color.get(channel)) not in (int, float) or not 0 <= color[channel] <= 255 for channel in ("r", "g", "b")):
            return False
        if type(color.get("a")) not in (int, float) or not 0 <= color["a"] <= 1:
            return False
    return True


def failure(message):
    return jsonify({"result": "false", "message": message})


def nonogram_dimensions(serialized_strokes, threshold):
    strokes = json.loads(serialized_strokes)
    if not isinstance(strokes, list) or type(threshold) not in (int, float):
        raise ValueError("invalid puzzle data")
    rows = cols = 5
    for stroke in strokes:
        if not isinstance(stroke, dict) or not isinstance(stroke.get("color"), dict):
            raise ValueError("invalid puzzle pixel")
        row, col, color = stroke.get("r"), stroke.get("c"), stroke["color"]
        if type(row) is not int or type(col) is not int or row < 0 or col < 0:
            raise ValueError("invalid puzzle coordinate")
        if any(type(color.get(channel)) not in (int, float) for channel in ("r", "g", "b")):
            raise ValueError("invalid puzzle color")
        if 0.299 * color["r"] + 0.587 * color["g"] + 0.144 * color["b"] <= threshold:
            rows = max(rows, row + 1)
            cols = max(cols, col + 1)
    return rows, cols


def create_app(test_config=None):
    app = Flask(__name__)
    database_path = Path(os.environ.get("PXLART_DATABASE", Path(app.root_path) / "instance" / "pxlart.sqlite")).resolve()
    app.config.update(
        SQLALCHEMY_DATABASE_URI=URL.create("sqlite", database=str(database_path)),
        DATABASE_FILE=database_path,
        MAX_CONTENT_LENGTH=16 * 1024 * 1024,
    )
    if test_config:
        app.config.update(test_config)
    origins = os.environ.get(
        "PXLART_CORS_ORIGINS",
        "https://pxlart.solopg.com,https://solopg.com,https://localhost:3000,http://localhost:3000",
    ).split(",")
    CORS(app, resources={r"/app/pxlart/*": {"origins": [origin.strip() for origin in origins if origin.strip()]}})
    db.init_app(app)

    @app.cli.command("init-db")
    def init_db():
        path = app.config["DATABASE_FILE"]
        if path is not None:
            path.parent.mkdir(parents=True, exist_ok=True)
        db.create_all()
        click.echo("Database initialized.")

    @app.before_request
    def require_database():
        if request.method == "OPTIONS" or request.path.rstrip("/") == "/app/pxlart":
            return None
        path = app.config["DATABASE_FILE"]
        if path is not None and not path.is_file():
            current_app.logger.error("SQLite database does not exist: %s", path)
            return failure("データベースがありません。サーバーの設定を確認してください。"), 503
        return None

    @app.errorhandler(RequestEntityTooLarge)
    def request_too_large(error):
        return failure("ファイルまたはデータが大きすぎます"), 413

    @app.post("/app/pxlart/")
    def pixelize():
        image = request.files.get("image")
        if not image or not image.filename:
            return failure("画像を選択してください")
        if "." not in image.filename or image.filename.rsplit(".", 1)[1].lower() not in ALLOWED_IMAGE_EXTENSIONS:
            return failure("非対応の拡張子です")
        max_size = request.form.get("max_size", "30")
        if len(max_size) > 3 or not max_size.isascii() or not max_size.isdecimal() or not 1 <= int(max_size) <= 100:
            return failure("画像の変換サイズは1〜100で指定してください")
        try:
            return jsonify(pixelize_image(image.stream, int(max_size)))
        except ValueError as error:
            return failure(str(error))

    @app.post("/app/pxlart/regist")
    def register():
        data = request.get_json(silent=True)
        if not valid_nonogram(data):
            return failure("入力内容を確認してください。盤面は30×30以下です。")
        try:
            words = (Path(app.root_path) / "ngword.csv").read_text(encoding="utf-8-sig").splitlines()
        except (OSError, UnicodeError):
            app.logger.exception("禁止語リストを読み込めません")
            return failure("サーバーの設定を確認してください")
        if any(word and word in data["title"] + data["answer"] for word in words):
            return failure("不適切な言葉が使用されています")
        item = Nonogram(
            title=data["title"], answer=data["answer"], strokes=json.dumps(data["strokes"]),
            threshold=data["threshold"], uuid=str(uuid.uuid4()),
            code="".join(secrets.choice(string.ascii_letters + string.digits) for _ in range(6)),
        )
        try:
            db.session.add(item)
            db.session.commit()
            return jsonify({"result": "true", "uuid": item.uuid, "code": item.code})
        except SQLAlchemyError:
            db.session.rollback()
            app.logger.exception("ノノグラムの登録に失敗しました")
            return failure("通信に失敗しました")

    @app.get("/app/pxlart/getNonograms")
    def list_nonograms():
        query = text("""
            SELECT n.id, n.title, n.uuid, n.view_count, n.created_at, n.strokes, n.threshold,
                   ifnull(e.value, 1) AS evaluation, n.delete_flag
            FROM nonogram n
            LEFT JOIN (
                SELECT MAX(cnt) cnt, value, uuid FROM
                    (SELECT uuid, count(value) cnt, value FROM evaluation GROUP BY uuid, value)
                GROUP BY uuid
            ) e ON n.uuid = e.uuid
            ORDER BY n.updated_at DESC
        """)
        try:
            items = []
            for row in db.session.execute(query):
                item = dict(row._mapping)
                strokes, threshold = item.pop("strokes"), item.pop("threshold")
                try:
                    item["rows"], item["cols"] = nonogram_dimensions(strokes, threshold)
                except (TypeError, ValueError):
                    app.logger.warning("ノノグラムのサイズを取得できません: %s", item["uuid"])
                    item["rows"], item["cols"] = None, None
                items.append(item)
            return jsonify(items)
        except SQLAlchemyError:
            app.logger.exception("ノノグラム一覧の取得に失敗しました")
            return failure("通信に失敗しました")

    @app.get("/app/pxlart/getNonogram")
    def get_nonogram():
        try:
            item = db.session.query(Nonogram).filter_by(uuid=request.args.get("id", "")).first()
            if item is None or any(value is None for value in (item.title, item.answer, item.strokes, item.threshold, item.uuid)):
                return failure("データがありません")
            strokes = json.loads(item.strokes)
            if not isinstance(strokes, list):
                app.logger.error("保存されたノノグラムの形式が不正です")
                return failure("データの取得に失敗しました")
            return jsonify({
                "title": item.title, "answer": item.answer, "strokes": strokes,
                "threshold": item.threshold, "uuid": item.uuid,
            })
        except (SQLAlchemyError, json.JSONDecodeError):
            app.logger.exception("ノノグラムの取得に失敗しました")
            return failure("データの取得に失敗しました")

    @app.route("/app/pxlart/evaluation", methods=["GET", "POST"])
    def evaluation():
        try:
            if request.method == "GET":
                query = text("SELECT value FROM evaluation WHERE uuid = :id GROUP BY value ORDER BY count(*) DESC, value LIMIT 1")
                row = db.session.execute(query, {"id": request.args.get("id", "")}).first()
                return jsonify({"result": "true", "evaluation": row[0] if row else 1})
            data = request.get_json(silent=True)
            if not isinstance(data, dict) or not isinstance(data.get("uuid"), str) or type(data.get("evaluation")) is not int or data["evaluation"] not in (0, 1, 2):
                return failure("入力内容に誤りがあります")
            db.session.add(Evaluation(uuid=data["uuid"], value=data["evaluation"]))
            db.session.commit()
            return jsonify({"result": "true", "message": "評価ありがとうございます"})
        except SQLAlchemyError:
            db.session.rollback()
            app.logger.exception("評価の処理に失敗しました")
            return failure("通信に失敗しました")

    @app.get("/app/pxlart/updateDt")
    def update_date():
        try:
            item = db.session.query(Nonogram).filter_by(uuid=request.args.get("id", "")).first()
            if item is None:
                return failure("データがありません")
            item.updated_at = datetime.now()
            item.view_count = (item.view_count or 0) + 1
            db.session.commit()
            return jsonify({"result": "true"})
        except SQLAlchemyError:
            db.session.rollback()
            app.logger.exception("閲覧数の更新に失敗しました")
            return failure("通信に失敗しました")

    @app.post("/app/pxlart/delete")
    def delete():
        data = request.get_json(silent=True)
        if not isinstance(data, dict) or not isinstance(data.get("uuid"), str) or not isinstance(data.get("code"), str):
            return failure("入力内容に誤りがあります")
        try:
            item = db.session.query(Nonogram).filter_by(uuid=data["uuid"]).first()
            if item is None:
                return failure("データがありません")
            if not item.code or not secrets.compare_digest(data["code"].encode("utf-8"), item.code.encode("utf-8")):
                return failure("コードに誤りがあります")
            db.session.delete(item)
            db.session.commit()
            return jsonify({"result": "true", "message": "削除しました"})
        except SQLAlchemyError:
            db.session.rollback()
            app.logger.exception("ノノグラムの削除に失敗しました")
            return failure("通信に失敗しました")

    return app


app = create_app()
