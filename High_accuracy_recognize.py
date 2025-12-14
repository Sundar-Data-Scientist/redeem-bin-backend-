import cv2
import face_recognition
import pickle
import numpy as np
from sklearn.svm import SVC

# load encodings
data = pickle.load(open("encodings.pkl", "rb"))
encodings = data["encodings"]
names = data["names"]

from sklearn.svm import SVC
from sklearn.neighbors import KNeighborsClassifier

unique_names = list(set(names))

# Automatic model selection
if len(unique_names) >= 2:
    print("Using SVM Classifier (High Accuracy)")
    clf = SVC(kernel='linear', probability=True)
else:
    print("Only one person registered → Using KNN Classifier")
    clf = KNeighborsClassifier(n_neighbors=1)

clf.fit(encodings, names)


# Load DNN detector
detector_dnn = cv2.dnn.readNetFromCaffe(
    "deploy.prototxt",
    "res10_300x300_ssd_iter_140000.caffemodel"
)

def detect_dnn(frame):
    (h, w) = frame.shape[:2]
    blob = cv2.dnn.blobFromImage(frame, 1.0, (300, 300),
                                 (104, 177, 123))
    detector_dnn.setInput(blob)
    detections = detector_dnn.forward()

    boxes = []
    for i in range(detections.shape[2]):
        conf = detections[0,0,i,2]
        if conf > 0.7:
            box = detections[0,0,i,3:7] * np.array([w,h,w,h])
            (x1,y1,x2,y2) = box.astype(int)
            boxes.append((x1,y1,x2,y2))
    return boxes

cap = cv2.VideoCapture(0)

while True:
    ret, frame = cap.read()
    if not ret:
        break

    boxes = detect_dnn(frame)

    for (x1, y1, x2, y2) in boxes:
        face = frame[y1:y2, x1:x2]
        rgb = cv2.cvtColor(face, cv2.COLOR_BGR2RGB)

        enc = face_recognition.face_encodings(rgb)
        if len(enc) > 0:
            enc = enc[0]
            pred = clf.predict([enc])[0]
            prob = clf.predict_proba([enc])[0].max()

            if prob > 0.70:
                text = f"{pred} ({prob:.2f})"
            else:
                text = "Unknown"

            cv2.putText(frame, text, (x1, y1 - 5),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.8, (255,255,255), 2)

        cv2.rectangle(frame, (x1,y1), (x2,y2), (0,255,0), 2)

    cv2.imshow("Recognition", frame)

    if cv2.waitKey(1) == ord('q'):
        break

cap.release()
cv2.destroyAllWindows()
