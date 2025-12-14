import cv2
import face_recognition
import numpy as np
import os
import pickle
import dlib
from imutils import face_utils

detector_dnn = cv2.dnn.readNetFromCaffe(
    "deploy.prototxt",
    "res10_300x300_ssd_iter_140000.caffemodel"
)

predictor = dlib.shape_predictor("shape_predictor_5_face_landmarks.dat")

encodings = []
names = []

def align_face(image, box):
    (x1, y1, x2, y2) = box
    face = image[y1:y2, x1:x2]
    gray = cv2.cvtColor(face, cv2.COLOR_BGR2GRAY)

    rect = dlib.rectangle(0, 0, face.shape[1], face.shape[0])
    shape = predictor(gray, rect)
    shape = face_utils.shape_to_np(shape)

    return aligned

def align_face_dlib(image, box):
    (x1, y1, x2, y2) = box
    face = image[y1:y2, x1:x2]

    if face.size == 0:
        return None

    gray = cv2.cvtColor(face, cv2.COLOR_BGR2GRAY)
    rect = dlib.rectangle(0, 0, face.shape[1], face.shape[0])
    shape = predictor(gray, rect)

    # Extract eye coordinates
    left_eye = (shape.part(2).x, shape.part(2).y)
    right_eye = (shape.part(0).x, shape.part(0).y)

    # Compute angle
    dy = right_eye[1] - left_eye[1]
    dx = right_eye[0] - left_eye[0]
    angle = np.degrees(np.arctan2(dy, dx)) 

    # Rotate image
    (h, w) = face.shape[:2]
    center = (w // 2, h // 2)
    M = cv2.getRotationMatrix2D(center, angle, 1.0)
    aligned = cv2.warpAffine(face, M, (w, h), flags=cv2.INTER_CUBIC)

    return aligned


def detect_dnn(frame):
    (h, w) = frame.shape[:2]
    blob = cv2.dnn.blobFromImage(frame, 1.0, (300, 300),
                                 (104.0, 177.0, 123.0))
    detector_dnn.setInput(blob)
    detections = detector_dnn.forward()

    boxes = []
    for i in range(0, detections.shape[2]):
        confidence = detections[0, 0, i, 2]
        if confidence > 0.7:  # high accuracy
            box = detections[0, 0, i, 3:7] * np.array([w, h, w, h])
            (x1, y1, x2, y2) = box.astype(int)
            boxes.append((x1, y1, x2, y2))
    return boxes


name = input("Enter name: ")

cap = cv2.VideoCapture(0)
count = 0

print("Look LEFT, RIGHT, UP, DOWN, NORMAL")

while True:
    ret, frame = cap.read()
    if not ret:
        break

    boxes = detect_dnn(frame)

    for (x1, y1, x2, y2) in boxes:

        aligned_face = align_face_dlib(frame, (x1, y1, x2, y2))
        if aligned_face is None:
            continue

        encoding = face_recognition.face_encodings(aligned_face)
        if len(encoding) > 0:
            encodings.append(encoding[0])
            names.append(name)
            count += 1
            print(f"Captured {count}")

        cv2.rectangle(frame, (x1, y1), (x2, y2), (0,255,0), 2)

    cv2.imshow("Register", frame)

    if cv2.waitKey(1) == ord('q') or count >= 25:
        break

cap.release()
cv2.destroyAllWindows()

with open("encodings.pkl", "wb") as f:
    pickle.dump({"encodings": encodings, "names": names}, f)

print("Registration Completed!")
