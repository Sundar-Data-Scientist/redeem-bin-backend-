# register_multi.py
import cv2
import face_recognition
import pickle
import os
import time

ENC_PATH = "encodings.pkl"

def load_encodings():
    if os.path.exists(ENC_PATH):
        with open(ENC_PATH, "rb") as f:
            return pickle.load(f)
    return {"encodings": [], "names": []}

def save_encodings(data):
    with open(ENC_PATH, "wb") as f:
        pickle.dump(data, f)
    print(f"[✓] Saved encodings to {ENC_PATH}")

def register_person(name, samples=5):
    data = load_encodings()

    cap = cv2.VideoCapture(0)
    if not cap.isOpened():
        print("ERROR: Camera not found.")
        return

    print(f"[INFO] Capturing {samples} encodings for: {name}")
    count = 0

    while count < samples:
        ret, frame = cap.read()
        if not ret:
            continue

        rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        boxes = face_recognition.face_locations(rgb)

        # Draw capture instructions
        cv2.putText(frame, f"Face {name} clearly | Samples: {count}/{samples}",
                    (10, 30), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0,255,0), 2)
        cv2.imshow("Register Face", frame)

        # If one face detected, capture it
        if len(boxes) == 1:
            enc = face_recognition.face_encodings(rgb, boxes)[0]
            data["encodings"].append(enc)
            data["names"].append(name)
            count += 1
            print(f"[+] Captured {count}/{samples}")
            time.sleep(0.5)

        # If too many faces detected
        elif len(boxes) > 1:
            cv2.putText(frame, "Multiple faces. Move others away.",
                        (10, 70), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0,0,255), 2)
            cv2.imshow("Register Face", frame)
            cv2.waitKey(1)

        if cv2.waitKey(1) & 0xFF == ord('q'):
            break

    save_encodings(data)
    cap.release()
    cv2.destroyAllWindows()
    print(f"[✓] Registration completed for {name}")

if __name__ == "__main__":
    name = input("Enter name to register: ").strip()
    if name:
        register_person(name)
    else:
        print("Name cannot be empty!")
