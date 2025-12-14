# register_haar.py
import cv2
import face_recognition
import pickle
import os
import time
import numpy as np

ENC_PATH = "encodings.pkl"
CASCADE_PATH = cv2.data.haarcascades + "haarcascade_frontalface_default.xml"
SAMPLES = 5           # number of encodings to collect per person (adjust)
SLEEP_BETWEEN = 0.4   # seconds between captures to allow small head movement

def load_encodings():
    if os.path.exists(ENC_PATH):
        with open(ENC_PATH, "rb") as f:
            return pickle.load(f)
    return {"encodings": [], "names": []}

def save_encodings(data):
    with open(ENC_PATH, "wb") as f:
        pickle.dump(data, f)
    print(f"[✓] Saved {len(data['names'])} encodings to {ENC_PATH}")

def register_person(name, samples=SAMPLES):
    if not name:
        print("Name empty. Exiting.")
        return

    face_cascade = cv2.CascadeClassifier(CASCADE_PATH)
    if face_cascade.empty():
        raise RuntimeError(f"Failed to load cascade at: {CASCADE_PATH}")

    data = load_encodings()
    cap = cv2.VideoCapture(0)
    if not cap.isOpened():
        print("ERROR: Could not open camera.")
        return

    collected = 0
    print(f"[INFO] Position your face in front of the camera. Collecting {samples} samples for '{name}'")

    while collected < samples:
        ret, frame = cap.read()
        if not ret:
            continue

        gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
        # faster detect on grayscale
        faces = face_cascade.detectMultiScale(gray, scaleFactor=1.1, minNeighbors=5, minSize=(80,80))

        # draw rectangles on preview
        for (x, y, w, h) in faces:
            cv2.rectangle(frame, (x,y), (x+w, y+h), (0,255,0), 2)

        instruction = f"Samples: {collected}/{samples}  -  Press 'q' to cancel"
        cv2.putText(frame, instruction, (10,30), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (255,255,255), 2)
        cv2.imshow("Register (Haar)", frame)

        # prefer exactly 1 face
        if len(faces) == 1:
            x, y, w, h = faces[0]
            # convert bbox to face_recognition location format (top, right, bottom, left)
            top, right, bottom, left = y, x + w, y + h, x
            # face_recognition expects RGB
            rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
            try:
                encs = face_recognition.face_encodings(rgb, [(top, right, bottom, left)])
            except Exception as e:
                print("[WARN] face_recognition failed to compute encoding:", e)
                encs = []

            if encs:
                enc = encs[0]
                data["encodings"].append(enc)
                data["names"].append(name)
                collected += 1
                print(f"[+] Collected {collected}/{samples}")
                time.sleep(SLEEP_BETWEEN)
        elif len(faces) > 1:
            cv2.putText(frame, "Multiple faces detected — show only one face", (10,70),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.6, (0,0,255), 2)
            cv2.imshow("Register (Haar)", frame)
            cv2.waitKey(1)

        # quit early
        if cv2.waitKey(1) & 0xFF == ord('q'):
            print("Registration cancelled by user.")
            break

    save_encodings(data)
    cap.release()
    cv2.destroyAllWindows()
    print(f"[✓] Done. Registered {name} with {collected} samples.")

if __name__ == "__main__":
    name = input("Enter name to register: ").strip()
    register_person(name)
