import cv2
import face_recognition
import pickle
import os
import numpy as np
import datetime
import winsound

ENC_PATH = "encodings.pkl"

# Room assignment: camera_id -> room_team
CAMERA_ROOMS = {
    0: "A",   # Camera 0 monitors Team-A room
    1: "B"    # Camera 1 monitors Team-B room
}

UNKNOWN_DIR = "intruders"
os.makedirs(UNKNOWN_DIR, exist_ok=True)

TOLERANCE = 0.48

# ---------------------------
# Load saved encodings
# ---------------------------
with open(ENC_PATH, "rb") as f:
    data = pickle.load(f)

known_encodings = data["encodings"]
known_names = data["names"]
known_teams = data["teams"]    # NEW

# ---------------------------
# Run detection for a camera
# ---------------------------
def run_camera(camera_id):

    room_team = CAMERA_ROOMS[camera_id]
    print(f"[INFO] Camera {camera_id} monitoring cell: cell-{room_team}")

    cap = cv2.VideoCapture(camera_id)
    if not cap.isOpened():
        print(f"ERROR: Camera {camera_id} failed to open.")
        return

    while True:
        ret, frame = cap.read()
        if not ret:
            break

        small = cv2.resize(frame, (0,0), fx=0.5, fy=0.5)
        rgb_small = cv2.cvtColor(small, cv2.COLOR_BGR2RGB)

        boxes = face_recognition.face_locations(rgb_small)
        encodings = face_recognition.face_encodings(rgb_small, boxes)

        for enc, (top, right, bottom, left) in zip(encodings, boxes):

            # scale back
            top *= 2; right *= 2; bottom *= 2; left *= 2

            dists = face_recognition.face_distance(known_encodings, enc)
            idx = np.argmin(dists)

            if dists[idx] <= TOLERANCE:
                name = known_names[idx]
                person_team = known_teams[idx]
            else:
                name = "Unknown"
                person_team = "Unknown"

            # Check if wrong person entered room
            if person_team != room_team:

                # ALARM
                winsound.Beep(1500, 300)

                # Save intruder photo
                timestamp = datetime.datetime.now().strftime("%Y%m%d_%H%M%S")
                filename = f"{UNKNOWN_DIR}/{name}_{person_team}_in_Team-{room_team}_{timestamp}.jpg"
                cv2.imwrite(filename, frame)

                msg = f"INTRUDER: {name} (Team-{person_team}) entered Team-{room_team} room!"
                print(msg)

                # red box for intruder
                color = (0, 0, 255)

            else:
                # green box for allowed person
                color = (0, 255, 0)

            cv2.rectangle(frame, (left, top), (right, bottom), color, 2)
            cv2.putText(frame, f"{name} (cell {person_team})", (left, top-10),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.7, color, 2)

        cv2.imshow(f"Camera {camera_id}", frame)

        if cv2.waitKey(1) & 0xFF == ord('q'):
            break

    cap.release()
    cv2.destroyAllWindows()



# ---------------------------
# Start both cameras
# ---------------------------
if __name__ == "__main__":
    # Run both cameras (you can also run them in separate threads)
    run_camera(0)   # Team A Room
    run_camera(1)   # Team B Room
