
from flask import Flask, request, jsonify
from flask_cors import CORS
from insightface.app import FaceAnalysis
import numpy as np
import os
import cv2
import requests
import tempfile

app = Flask(__name__)
CORS(app)

# Keep this consistent with your existing Node.js backend.
NODE_API_URL = "http://127.0.0.1:5000"

# Keep the existing matching threshold for now.
MATCH_THRESHOLD = 0.5


def cosine_similarity(a, b):
    a = np.asarray(a, dtype=np.float32)
    b = np.asarray(b, dtype=np.float32)

    if a.shape != b.shape:
        raise ValueError(
            f"Embedding shape mismatch: {a.shape} vs {b.shape}"
        )

    norm_a = np.linalg.norm(a)
    norm_b = np.linalg.norm(b)

    if norm_a == 0 or norm_b == 0:
        return 0.0

    return float(np.dot(a, b) / (norm_a * norm_b))


# Load InsightFace once when the server starts.
face_app = FaceAnalysis(name="buffalo_l")
face_app.prepare(ctx_id=0)


def largest_face(faces):
    return max(
        faces,
        key=lambda face: (
            (face.bbox[2] - face.bbox[0])
            * (face.bbox[3] - face.bbox[1])
        ),
    )


@app.route("/")
def home():
    return jsonify({
        "message": "AI Photo Finder service is running"
    })


@app.route("/extract-face", methods=["POST"])
def extract_face():
    if "image" not in request.files:
        return jsonify({"message": "No image uploaded"}), 400

    image = request.files["image"]

    temp_path = None

    try:
        with tempfile.NamedTemporaryFile(
            suffix=".jpg", delete=False
        ) as temp:
            temp_path = temp.name

        image.save(temp_path)
        img = cv2.imread(temp_path)

        if img is None:
            return jsonify({"message": "Could not read image"}), 400

        faces = face_app.get(img)

        if len(faces) == 0:
            return jsonify({"message": "No face detected"}), 400

        face = largest_face(faces)

        return jsonify({
            "message": "Face detected successfully",
            "embedding": face.embedding.tolist()
        })

    except Exception:
        app.logger.exception("EXTRACT FACE ERROR")
        return jsonify({"message": "Face extraction failed"}), 500

    finally:
        if temp_path and os.path.exists(temp_path):
            os.remove(temp_path)


@app.route("/process-photo", methods=["POST"])
def process_photo():
    data = request.get_json(silent=True)

    if not data:
        return jsonify({"message": "No data provided"}), 400

    image_path = data.get("imagePath")

    if not image_path:
        return jsonify({"message": "imagePath is required"}), 400

    img = cv2.imread(image_path)

    if img is None:
        return jsonify({
            "message": "Could not read image",
            "imagePath": image_path
        }), 400

    try:
        faces = face_app.get(img)
        face_data = []

        for face in faces:
            face_data.append({
                "embedding": face.embedding.tolist(),
                "boundingBox": face.bbox.tolist()
            })

        print(
            f"PROCESS PHOTO: {os.path.basename(image_path)} "
            f"| Faces detected: {len(face_data)}"
        )

        return jsonify({"faces": face_data})

    except Exception:
        app.logger.exception("PROCESS PHOTO ERROR")
        return jsonify({"message": "Photo processing failed"}), 500


@app.route("/find-photos", methods=["POST"])
def find_photos():
    if "image" not in request.files:
        return jsonify({"message": "No image uploaded"}), 400

    event_id = request.form.get("eventId")

    if not event_id:
        return jsonify({"message": "eventId is required"}), 400

    image = request.files["image"]
    temp_path = None

    try:
        # 1. Save and read the selfie.
        with tempfile.NamedTemporaryFile(
            suffix=".jpg", delete=False
        ) as temp:
            temp_path = temp.name

        image.save(temp_path)
        img = cv2.imread(temp_path)

        if img is None:
            return jsonify({"message": "Could not read selfie"}), 400

        # 2. Extract the largest face from the selfie.
        detected_faces = face_app.get(img)

        if len(detected_faces) == 0:
            return jsonify({"message": "No face detected in selfie"}), 400

        selfie_embedding = largest_face(detected_faces).embedding

        print(f"FIND PHOTOS: Event ID: {event_id}")
        print("FIND PHOTOS: Selfie face detected")
        print("FIND PHOTOS: Selfie embedding shape:",
              selfie_embedding.shape)

        # 3. Retrieve face data from Node.js.
        try:
            response = requests.get(
                f"{NODE_API_URL}/api/events/{event_id}/faces",
                timeout=30
            )
        except requests.RequestException:
            app.logger.exception("Could not connect to Node.js face API")
            return jsonify({
                "message": "Could not connect to event face-data service"
            }), 502

        if response.status_code != 200:
            print("FACE API STATUS:", response.status_code)
            print("FACE API RESPONSE:", response.text[:1000])

            return jsonify({
                "message": "Could not get event face data"
            }), 502

        try:
            event_data = response.json()
        except ValueError:
            return jsonify({
                "message": "Event face-data service returned invalid JSON"
            }), 502

        if not isinstance(event_data, dict):
            return jsonify({
                "message": "Unexpected event face-data response"
            }), 502

        event_faces = event_data.get("faces")

        if not isinstance(event_faces, list):
            print("FACE API KEYS:", list(event_data.keys()))
            return jsonify({
                "message": "Event face data is missing or has an unexpected format"
            }), 502

        print("FIND PHOTOS: Stored face records:", len(event_faces))

        if len(event_faces) == 0:
            return jsonify({
                "message": "No face embeddings are stored for this event. Reprocess the event photos.",
                "matches": []
            })

        # 4. Compare the selfie with each stored face.
        best_matches = {}
        valid_embeddings = 0

        for face in event_faces:
            if not isinstance(face, dict):
                continue

            filename = face.get("filename")
            embedding = face.get("embedding")
            url = face.get("url")

            if not filename or embedding is None:
                print("SKIPPING INVALID FACE RECORD:", face.keys())
                continue

            try:
                similarity = cosine_similarity(
                    selfie_embedding,
                    embedding
                )
            except (ValueError, TypeError) as error:
                print(
                    f"SKIPPING INVALID EMBEDDING for {filename}:",
                    str(error)
                )
                continue

            valid_embeddings += 1

            print(
                f"PHOTO: {filename} | "
                f"Similarity: {similarity:.4f}"
            )

            if similarity >= MATCH_THRESHOLD:
                current = best_matches.get(filename)

                if (
                    current is None
                    or similarity > current["similarity"]
                ):
                    best_matches[filename] = {
                        "filename": filename,
                        "url": url,
                        "similarity": similarity
                    }

        matches = sorted(
            best_matches.values(),
            key=lambda item: item["similarity"],
            reverse=True
        )

        print("FIND PHOTOS: Valid embeddings:", valid_embeddings)
        print("FIND PHOTOS: Matching photos:", len(matches))

        if valid_embeddings == 0:
            return jsonify({
                "message": "No valid face embeddings were found in the event data.",
                "matches": []
            })

        return jsonify({
            "message": "Matching completed",
            "matches": matches
        })

    except Exception:
        app.logger.exception("FIND PHOTOS ERROR")
        return jsonify({
            "message": "An error occurred while finding photos"
        }), 500

    finally:
        if temp_path and os.path.exists(temp_path):
            os.remove(temp_path)


if __name__ == "__main__":
    app.run(
        host="0.0.0.0",
        port=8000,
        debug=True
    )
