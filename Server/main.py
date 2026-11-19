from flask import Flask, jsonify
from flask_cors import CORS



app = Flask(__name__)
cors = CORS(app, origins='*')

@app.route("/api/events", methods=['GET'])
def users():
    return jsonify(
        
    )


if __name__ == '__main__':
    app.run(debug=True, port=8080)