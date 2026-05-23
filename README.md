# Care OB/GYN AI Assistant - Local Development Setup

This project consists of a React frontend and is prepared to connect either to the Cloud Gemini API or a local MedGemma server. 

## 1. Frontend Development Setup (Node.js)

Since this is a Node.js project using `npm`, all frontend dependencies and configurations are already defined in the `package.json` file. You **do not** need to install them individually.

### Prerequisites:
- **Node.js** (v18 or higher)
- **npm** (comes with Node.js)

### Installation:
Open your terminal in the workspace directory and run:

```bash
npm install
```

This will automatically install all required frontend libraries, which include:
- `react` & `react-dom` - UI library
- `vite` - Build tool and development server
- `@tailwindcss/vite` & `tailwindcss` - Styling framework
- `lucide-react` - UI icons
- `@google/genai` - Google Gemini SDK for connecting to the cloud LLM fallback
- `typescript` & related `@types/*` - For type safety

### Running the App:
To start the React development server:
```bash
npm run dev
```

---

## 2. Local MedGemma Backend Setup (Python)

If you are setting up the local MedGemma AI model, you will need a Python environment to host the inference server.

### Prerequisites:
- **Python** (3.10 or higher)
- **pip**

### Installation:
We created a `requirements.txt` file for the AI server dependencies. In your Python environment (we recommend using `venv` or `conda`), run:

```bash
pip install -r requirements.txt
```

This installs typical Python libraries needed for local model hosting:
- `fastapi` & `uvicorn` (For creating the local API server)
- `transformers`, `torch`, `accelerate` (For loading and running MedGemma)
- *(Optional)* `vllm` or `llama-cpp-python` depending on how you plan to serve the model.

### Connecting the Frontend to Your Local MedGemma
Once your local Python server is running (e.g., exposing an OpenAI-compatible endpoint at `http://localhost:1234/v1/chat/completions`), open `src/services/apiService.ts` in your IDE and set:

```typescript
const USE_LOCAL_MEDGEMMA = true;
const LOCAL_API_URL = 'http://localhost:1234/v1/chat/completions';
```
