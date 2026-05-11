# TOX // Hybrid P2P Accelerator 🚀

<div align="center">
  <p><strong>A high-performance, resilient, and distributed P2P file transfer system built using WebRTC.</strong></p>
</div>

---

## 🧠 Overview

TOX is a **torrent-inspired distributed file transfer system** that eliminates central server bottlenecks by combining **WebRTC-based P2P networking** with a **hybrid fallback architecture**.

It demonstrates advanced concepts in:

* Distributed systems
* Networking protocols
* Browser-based storage engineering

---

## ⚡ Key Features

### 🔹 Rarest-First Swarm Engine

* Implements a **torrent-style rarest-first scheduling algorithm**
* Dynamically builds a **global chunk availability map**
* Prevents swarm deadlocks and maximizes throughput

---

### 🔹 Hybrid P2P + Server Architecture

* Primary transfer via **WebRTC data channels**
* Automatic **server fallback for missing chunks**
* Guarantees **100% file completion even under peer failure**

---

### 🔹 Persistent Streaming to Disk

* Uses **File System Access API + IndexedDB**
* Streams chunks directly to disk (no RAM overload)
* Supports **resume after refresh/crash**

---

### 🔹 Download Control System

* Full lifecycle control:

  * Pause / Resume / Cancel
  * Priority-based scheduling
* State-machine driven architecture

---

### 🔹 Multi-Tab Synchronization

* Uses **BroadcastChannel API**
* Real-time sync of downloads across tabs

---

### 🔹 Resilient Architecture

* Eliminates React lifecycle crashes via:

  * Strict ref separation
  * Type-safe cleanup handling
* Designed for **zero memory leaks**

---

## 🛠️ Tech Stack

* **Frontend:** React.js, Redux Toolkit, TailwindCSS
* **P2P Networking:** WebRTC (DataChannels), Custom signaling
* **Backend:** Node.js (Express)
* **Database:** Firebase Firestore
* **Storage:** IndexedDB, File System Access API

---

## 📡 How It Works

1. **Upload:** File metadata indexed and stored
2. **Discovery:** Peers located via signaling + heartbeat
3. **Connection:** WebRTC channels established
4. **Transfer:** Chunks requested using rarest-first scheduling
5. **Persistence:** Data streamed directly to disk
6. **Recovery:** Resume from exact chunk after interruption

---

## 🚀 Highlights

* Built a **torrent-class P2P engine in the browser**
* Designed a **custom chunk scheduling algorithm**
* Implemented **true resumable downloads with disk streaming**
* Combined **decentralized + centralized hybrid architecture**

---

> Developed as a deep exploration of distributed systems, networking, and browser-level storage limits.
