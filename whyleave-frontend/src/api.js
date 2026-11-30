
import axios from "axios";

const API = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://127.0.0.1:8000",
  timeout: 30000,
});

export const getHealth = () => API.get("/health");
export const getStats = () => API.get("/stats");
export const getModelInfo = () => API.get("/model-info");
export const getCards = (lang = "en") => API.get("/cards", { params: { lang } });
export const getSessions = (level, limit = 500) =>
  API.get("/sessions", { params: { level: level || undefined, limit } });

export const getExplanation = (id, lang = "en") =>
  API.get(`/explain/${id}`, { params: { lang } });

export const getInsight = (id, lang = "en", ai = true) =>
  API.get(`/insight/${id}`, { params: { lang, ai } });

export const postFeedback = (payload) => API.post("/feedback", payload);
export const getFeedbackSummary = () => API.get("/feedback/summary");

export const simulateWhatIf = (payload) => API.post("/whatif", payload);

export const askWhyLeave = (question, lang = "en") =>
  API.post("/ask", { question, lang });

export const postEvent = (payload) => API.post("/events", payload);
export const predictEvent = (payload) => API.post("/predict", payload);

export default API;
