# register.py
import cv2
import face_recognition
import pickle
import os
import time
import numpy as np

ENC_PATH = "encodings.pkl"


def load_encodings():
    """Load existing encodings or create new structure."""
    if os.path.exists(ENC_PATH):
        with open(ENC_PATH, "rb") as f:
            data = pickle.load(f)

        # Add missing 'teams' key for backward compatibility
        if "teams" not in data:
            print("[WARNING] 'teams' missing in encodings.pkl — creating empty list.")
            data["teams"] = []

        return data

    return {"encodings": [], "names": [], "teams": []}


def save_encodings(data):
    """Save encoding data to file."""
    with open(ENC_PATH, "wb") as f:
        pickle.dump(data, f)
    print(f"[+] Saved encodings to {ENC_PATH} (Total registered people: {len(set(data['names']))})")


def register_name_from_webcam(name, team, num_samples=5, delay_between=0.5):
    """Register a new person with multiple face samples."""

    data = load_encodings()

    cap = cv2.VideoCapture(0)
    if not cap.isOpened():
        print("ERROR: Could not open webcam.")
        return

    print(f"Press 's' to capture {num_samples} samples for '{name}' (Team-{team}) | Press 'q' to quit.")
    captured = 0
    samples = []

    while True:
        ret, frame = cap.read()
        if not ret:
            break

        small = cv2.resize(frame, (0, 0), fx=0.5, fy=0.5)
        cv2.putText(small, f"Press 's' to capture for: {name} | Team-{team}", (10, 20),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.5, (0, 255, 0), 1)
        cv2.imshow("Register (resize window)", small)

        key = cv2.waitKey(1) & 0xFF

        if key == ord('q'):
            break

        if key == ord('s'):
            print(f"[+] Starting capture of {num_samples} samples for {name} (Team-{team})...")

            while captured < num_samples:
                ret, frame = cap.read()
                if not ret:
                    continue

                rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
                boxes = face_recognition.face_locations(rgb, model="hog")

                if len(boxes) == 0:
                    cv2.putText(frame, "No face detected — move into view", (10, 30),
                                cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 0, 255), 2)
                    cv2.imshow("Register", frame)
                    cv2.waitKey(1)
                    time.sleep(0.25)
                    continue

                if len(boxes) > 1:
                    cv2.putText(frame, "Multiple faces detected — show only ONE person", (10, 30),
                                cv2.FONT_HERSHEY_SIMPLEX, 0.6, (0, 0, 255), 2)
                    cv2.imshow("Register", frame)
                    cv2.waitKey(1)
                    time.sleep(0.25)
                    continue

                # Get encoding for this face
                enc = face_recognition.face_encodings(rgb, boxes)[0]
                samples.append(enc)
                captured += 1

                print(f"Captured sample {captured}/{num_samples}")

                cv2.putText(frame, f"Captured {captured}/{num_samples}", (10, 60),
                            cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 255, 0), 2)
                cv2.imshow("Register", frame)
                cv2.waitKey(1)
                time.sleep(delay_between)

            # Average the face encodings → more stable
            avg_enc = np.mean(np.stack(samples), axis=0)

            data["encodings"].append(avg_enc)
            data["names"].append(name)
            data["teams"].append(team)

            save_encodings(data)
            print(f"[+] Registration complete for {name} (Team-{team})")
            break

    cap.release()
    cv2.destroyAllWindows()


if __name__ == "__main__":
    name = input("Enter name to register (no spaces recommended): ").strip()
    if not name:
        print("No name entered. Exiting.")
        exit()

    team = input("Enter team (A/B): ").strip().upper()
    if team not in ["A", "B"]:
        print("Invalid team. Choose A or B.")
        exit()

    register_name_from_webcam(name, team)
