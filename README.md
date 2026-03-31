# CYBER VISION - GMM BACKGROUND SUBTRACTION

**Real-time foreground/background segmentation using Gaussian Mixture Models (GMM)**

> Based on Stauffer & Grimson (CVPR 1999 / PAMI 2000)

---

## Live demo

**Try it now:** [https://jahnaviisingh.github.io/cyber-vision/](https://jahnaviisingh.github.io/cyber-vision/)

---

## 🎯 What it does

This web app uses your camera to detect moving objects in real time — just like how security cameras work!

| Panel | What You See |
|-------|--------------|
| 📷 **Original** | Your live camera feed |
| ⚪ **FG Mask** | Moving objects in white, background in black |
| 🎨 **Foreground** | Moving objects in original color on black |
| 🏞️ **Background** | Reconstructed static scene (what the camera thinks is "normal") |

---

## ⚙️ HOW IT WORKS

Each pixel is modeled as a mixture of **K Gaussian distributions**. The algorithm:

1. **Learns** what "normal" looks like over time
2. **Compares** each new pixel against learned models
3. **Flags** pixels that don't match as **foreground** (movement)
4. **Adapts** continuously to lighting changes

### Adjustable Parameters — Play with them in real time!

| Parameter | What It Does |
|-----------|--------------|
| **α** (Learning Rate) | How fast the model adapts to changes |
| **K** (Gaussians) | How many "layers" of background it remembers |
| **T** (Match Threshold) | How sensitive the detection is |
| **B** (Background Ratio) | How many components form the background |

---

## 🛠️ TECH STACK

- **Vanilla JavaScript** — No frameworks, pure implementation
- **HTML5 Canvas** — Real-time video rendering
- **MediaDevices API** — Camera access
- **Custom GMM** — Implemented from scratch (no libraries)

---

## 📚 REFERENCES

- Stauffer, C. & Grimson, W.E.L. (1999). *Adaptive Background Mixture Models for Real-Time Tracking*. CVPR.
- Stauffer, C. & Grimson, W.E.L. (2000). *Learning Patterns of Activity Using Real-Time Tracking*. PAMI.

---

## 👩‍💻 Author

**Jahnavi Singh**

---

## 📄 License

MIT
