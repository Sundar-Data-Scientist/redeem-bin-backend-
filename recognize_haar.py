# recognize_haar.py
import cv2
import face_recognition
import pickle
import os
import numpy as np
import time

ENC_PATH = "encodings.pkl"
CASCADE_PATH = cv2.data.haarcascades + "haarcascade_frontalface_default.xml"
TOLERANCE = 0.48      # lower = stricter. tweak 0.4..0.6
PROCESS_EVERY = 2     # process every N frames (skip to save cpu)

def load_encodings():
    if not os.path.exists(ENC_PATH):
        print("Encodings file not found. Run register_haar.py first.")
        return None
    with open(ENC_PATH, "rb") as f:
        return pickle.load(f)

def main():
    data = load_encodings()
    if data is None or len(data["encodings"]) == 0:
        return

    known_encodings = data["encodings"]
    known_names = data["names"]

    face_cascade = cv2.CascadeClassifier(CASCADE_PATH)
    if face_cascade.empty():
        raise RuntimeError(f"Failed to load cascade at: {CASCADE_PATH}")

    cap = cv2.VideoCapture(0)
    if not cap.isOpened():
        print("ERROR: Could not open camera.")
        return

    frame_no = 0
    last_draw = []  # store last-detected boxes and labels to draw in skipped frames

    print("[INFO] Starting recognition. Press 'q' to quit.")

    while True:
        ret, frame = cap.read()
        if not ret:
            continue

        display = frame.copy()
        frame_no += 1

        if frame_no % PROCESS_EVERY == 0:
            gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
            faces = face_cascade.detectMultiScale(gray, scaleFactor=1.1, minNeighbors=5, minSize=(80,80))

            draw_items = []
            rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)

            for (x, y, w, h) in faces:
                top, right, bottom, left = y, x + w, y + h, x
                # compute embedding using face_recognition for this bbox
                try:
                    encs = face_recognition.face_encodings(rgb, [(top, right, bottom, left)])
                except Exception as e:
                    encs = []
                name = "Unknown"
                dist = None
                if encs:
                    enc = encs[0]
                    dists = face_recognition.face_distance(known_encodings, enc)
                    if len(dists) > 0:
                        best_idx = np.argmin(dists)
                        best_dist = float(dists[best_idx])
                        dist = best_dist
                        if best_dist <= TOLERANCE:
                            name = known_names[best_idx]
                draw_items.append((x, y, w, h, name, dist))

            last_draw = draw_items

        # draw rectangles + labels (use last_draw even on skipped frames)
        for (x, y, w, h, name, dist) in last_draw:
            cv2.rectangle(display, (x, y), (x + w, y + h), (0, 255, 0), 2)
            label = name if dist is None else f"{name} ({dist:.2f})"
            # background for text
            (text_w, text_h), _ = cv2.getTextSize(label, cv2.FONT_HERSHEY_SIMPLEX, 0.7, 2)
            cv2.rectangle(display, (x, y + h + 5), (x + text_w + 8, y + h + 5 + text_h + 6), (0,255,0), -1)
            cv2.putText(display, label, (x + 3, y + h + 5 + text_h + 2),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0,0,0), 2)

        cv2.imshow("Recognition (Haar + face_recognition)", display)

        if cv2.waitKey(1) & 0xFF == ord('q'):
            break

    cap.release()
    cv2.destroyAllWindows()

if __name__ == "__main__":
    main()
