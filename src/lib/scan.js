// 화면 안에서 카메라로 QR을 읽을 수 있는 브라우저인지
export const Detector = typeof window !== 'undefined' ? window.BarcodeDetector : undefined
export const canScan = !!Detector && typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia
