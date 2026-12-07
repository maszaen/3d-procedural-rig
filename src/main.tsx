import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App";

// Tanpa StrictMode: di mode dev ia menjalankan efek dua kali → Engine & seluruh peta dibangun-hancur-dibangun ulang (load 2× lebih lama)
createRoot(document.getElementById("root")!).render(<App />);
