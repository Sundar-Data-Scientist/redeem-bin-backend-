# recognize_multi.py
import cv2
import face_recognition
import pickle
import numpy as np
import time
import os

ENC_PATH = "encodings.pkl"
TOLERANCE = 0.48  # adjust if needed

def load_encodings():
    if not os.path.exists(ENC_PATH):
        print("Encodings not found! Run register script first.")
        return None
    with open(ENC_PATH, "rb") as f:
        return pickle.load(f)

def main():
    data = load_encodings()
    if data is None:
        return

    known_enc = data["encodings"]
    known_names = data["names"]

    cap = cv2.VideoCapture(0)
    if not cap.isOpened():
        print("Camera not found.")
        return

    print("[INFO] Running real-time recognition... Press Q to exit.")

    while True:
        ret, frame = cap.read()
        if not ret:
            continue

        small = cv2.resize(frame, (0,0), fx=0.5, fy=0.5)
        rgb_small = cv2.cvtColor(small, cv2.COLOR_BGR2RGB)

        boxes = face_recognition.face_locations(rgb_small)
        encs = face_recognition.face_encodings(rgb_small, boxes)

        for (top, right, bottom, left), enc in zip(boxes, encs):
            distances = face_recognition.face_distance(known_enc, enc)
            idx = np.argmin(distances)
            best_dist = distances[idx]

            if best_dist < TOLERANCE:
                name = known_names[idx]
            else:
                name = "Unknown"

            # scale boxes back to original size
            top, right, bottom, left = top*2, right*2, bottom*2, left*2

            # draw box
            cv2.rectangle(frame, (left, top), (right, bottom), (0,255,0), 2)
            cv2.putText(frame, f"{name} ({best_dist:.2f})", (left, bottom + 25),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.8, (0,255,0), 2)

        cv2.imshow("Face Recognition", frame)

        if cv2.waitKey(1) & 0xFF == ord('q'):
            break

    cap.release()
    cv2.destroyAllWindows()

if __name__ == "__main__":
    main()
