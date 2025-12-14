import cv2
import face_recognition
import pickle
import os
import numpy as np
import time
import winsound
import datetime

ENC_PATH = "encodings.pkl"
TOLERANCE = 0.48  # lower = stricter; adjust between 0.4..0.6

# Folder to save unknown faces
UNKNOWN_DIR = "unknown_faces"
os.makedirs(UNKNOWN_DIR, exist_ok=True)


def load_encodings():
    if not os.path.exists(ENC_PATH):
        print("No encodings file found. Run register.py first.")
        return None
    with open(ENC_PATH, "rb") as f:
        return pickle.load(f)


def main():
    data = load_encodings()
    if data is None or len(data["encodings"]) == 0:
        return

    known_encodings = data["encodings"]
    known_names = data["names"]

    cap = cv2.VideoCapture(0)
    if not cap.isOpened():
        print("ERROR: Could not open webcam.")
        return

    process_every = 2  # process every N frames to save CPU
    frame_count = 0

    draw_info = []  # initialize

    while True:
        ret, frame = cap.read()
        if not ret:
            break
        display_frame = frame.copy()

        small = cv2.resize(frame, (0, 0), fx=0.5, fy=0.5)
        rgb_small = cv2.cvtColor(small, cv2.COLOR_BGR2RGB)

        if frame_count % process_every == 0:
            boxes = face_recognition.face_locations(rgb_small, model="hog")
            encodings = face_recognition.face_encodings(rgb_small, boxes)
            names = []

            draw_info = []  # reset each cycle

            for enc in encodings:
                dists = face_recognition.face_distance(known_encodings, enc)
                if len(dists) > 0:
                    best_idx = np.argmin(dists)
                    best_dist = dists[best_idx]
                    if best_dist <= TOLERANCE:
                        name = known_names[best_idx]
                    else:
                        name = "Unknown"
                else:
                    name = "Unknown"

                names.append((name, best_dist if len(dists) > 0 else None))

            # process boxes and names together
            for ((top, right, bottom, left), (name, dist)) in zip(boxes, names):
                # scale bounds back up
                top *= 2
                right *= 2
                bottom *= 2
                left *= 2

                # ===============================
                #   ALERT & SAVE UNKNOWN FACE
                # ===============================
                if name == "Unknown":
                    # beep alert
                    winsound.Beep(1000, 200)

                    # save unknown face with timestamp
                    timestamp = datetime.datetime.now().strftime("%Y%m%d_%H%M%S_%f")
                    filename = f"{UNKNOWN_DIR}/unknown_{timestamp}.jpg"

                    face_crop = frame[top:bottom, left:right]
                    if face_crop.size > 0:
                        cv2.imwrite(filename, face_crop)

                draw_info.append((top, right, bottom, left, name, dist))

        # drawing
        try:
            for top, right, bottom, left, name, dist in draw_info:

                # red for unknown, green for known
                if name == "Unknown":
                    box_color = (0, 0, 255)  # RED
                else:
                    box_color = (0, 255, 0)  # GREEN

                cv2.rectangle(display_frame, (left, top), (right, bottom), box_color, 2)

                label = f"{name}"
                if dist is not None:
                    label += f" ({dist:.2f})"

                (w, h), _ = cv2.getTextSize(label, cv2.FONT_HERSHEY_SIMPLEX, 0.6, 1)
                cv2.rectangle(display_frame, (left, bottom + 5),
                              (left + w + 6, bottom + 5 + h + 4), box_color, -1)

                cv2.putText(display_frame, label, (left + 3, bottom + 5 + h),
                            cv2.FONT_HERSHEY_SIMPLEX, 0.6, (0, 0, 0), 1)

        except NameError:
            pass

        cv2.imshow("Face Recognition", display_frame)
        frame_count += 1

        key = cv2.waitKey(1) & 0xFF
        if key == ord('q'):
            break

    cap.release()
    cv2.destroyAllWindows()


if __name__ == "__main__":
    main()
