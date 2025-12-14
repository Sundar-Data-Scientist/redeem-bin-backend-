import cv2
import face_recognition
import pickle
import os
import numpy as np
import datetime
import threading
import winsound
import time

ENC_PATH = "encodings.pkl"
UNKNOWN_DIR = "intruders"
os.makedirs(UNKNOWN_DIR, exist_ok=True)

TOLERANCE = 0.48

# ------------------------------------------------------
#  CAMERA CONFIGURATION — EDIT THESE ONLY
# ------------------------------------------------------
CAMERA_SOURCES = {
    "Team-A": "rtsp://admin:Sundar%401506@192.168.1.22:554/cam/realmonitor?channel=1&subtype=00",
    "Team-B": "rtsp://admin:Sundar%401506@192.168.1.22:554/cam/realmonitor?channel=1&subtype=00"
}

# Each camera is mapped to the team room it monitors
# Example: Camera 192.168.1.22 is monitoring Jail A, etc.
# ------------------------------------------------------


# ------------------------------------------------------
# Load Encodings
# ------------------------------------------------------
with open(ENC_PATH, "rb") as f:
    data = pickle.load(f)

known_encodings = data["encodings"]
known_names = data["names"]
known_teams = data["teams"]


# ------------------------------------------------------
# Camera Thread Function
# ------------------------------------------------------
def monitor_camera(room_team, rtsp_url):

    print(f"[INFO] Starting camera for Jail-{room_team}: {rtsp_url}")

    cap = cv2.VideoCapture(rtsp_url)

    while True:

        # If camera failed, try reconnect
        if not cap.isOpened():
            print(f"[WARN] Lost connection to {rtsp_url}, retrying...")
            time.sleep(2)
            cap = cv2.VideoCapture(rtsp_url)
            continue

        ret, frame = cap.read()
        if not ret:
            print(f"[WARN] No frame from {rtsp_url}, reconnecting...")
            time.sleep(1)
            cap = cv2.VideoCapture(rtsp_url)
            continue

        # Smaller frame for faster processing
        small = cv2.resize(frame, (0, 0), fx=0.5, fy=0.5)
        rgb_small = cv2.cvtColor(small, cv2.COLOR_BGR2RGB)

        boxes = face_recognition.face_locations(rgb_small)
        encodings = face_recognition.face_encodings(rgb_small, boxes)

        for enc, (top, right, bottom, left) in zip(encodings, boxes):

            # Scale to original
            top *= 2; right *= 2; bottom *= 2; left *= 2

            dists = face_recognition.face_distance(known_encodings, enc)
            idx = np.argmin(dists)

            if dists[idx] <= TOLERANCE:
                name = known_names[idx]
                person_team = known_teams[idx]
            else:
                name = "Unknown"
                person_team = "Unknown"

            # Unauthorized entry
            if person_team != room_team:

                winsound.Beep(1500, 300)

                timestamp = datetime.datetime.now().strftime("%Y%m%d_%H%M%S")
                filename = f"{UNKNOWN_DIR}/{name}_{person_team}_in_Jail-{room_team}_{timestamp}.jpg"
                cv2.imwrite(filename, frame)

                print(f"⚠ INTRUDER: {name} (Team {person_team}) entered Jail-{room_team}")

                color = (0, 0, 255)  # RED
            else:
                color = (0, 255, 0)  # GREEN

            cv2.rectangle(frame, (left, top), (right, bottom), color, 2)
            cv2.putText(frame, f"{name} (Team {person_team})", 
                        (left, top - 10),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.7, color, 2)

        cv2.imshow(f"Jail-{room_team}", frame)

        if cv2.waitKey(1) & 0xFF == ord('q'):
            break

    cap.release()


# ------------------------------------------------------
# Start All Camera Threads
# ------------------------------------------------------
if __name__ == "__main__":

    threads = []

    for room_team, rtsp_url in CAMERA_SOURCES.items():
        t = threading.Thread(target=monitor_camera, args=(room_team, rtsp_url))
        t.start()
        threads.append(t)

    for t in threads:
        t.join()

    cv2.destroyAllWindows()
