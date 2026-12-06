# Seismic Network Illegal Extraction Detector

Interactive geophysical monitoring workbench demonstrating how **existing earthquake seismometer networks** can detect illegal mining blasts, heavy excavators, and logging truck convoys by classifying the 10–45 Hz anthropogenic "noise" normally filtered out.

## Features
- **Broadband vs. Earthquake-Bandpass Comparison**: Visualizes signals lost to traditional 1–5 Hz earthquake filters.
- **Spectral Centroid, Harmonic Index & STA/LTA Classifier**: Separates quarry blasts, continuous hydraulic excavators, passing logging trucks, and natural micro-earthquakes.
- **Interactive 20×20 km TDOA Array Map**: Click anywhere inside the protected reserve to move the acoustic source and inspect triangulation error.

## Local Verification
```bash
npm install
npm test
npm run build
```
