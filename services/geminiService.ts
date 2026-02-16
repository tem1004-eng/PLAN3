
import { GoogleGenAI, Type } from "@google/genai";
import { AIInsight, Mood } from "../types";

// Helper to get AI instance safely
const getAI = () => {
  // process가 정의되지 않은 환경(순수 클라이언트 사이드) 대응
  try {
    const apiKey = typeof process !== 'undefined' ? process.env?.API_KEY : null;
    
    if (!apiKey) {
      console.error("❌ [Lumina Error] API_KEY가 시스템에서 발견되지 않았습니다.");
      console.info("해결 방법: Vercel 프로젝트 설정 -> Environment Variables -> API_KEY 추가 -> Deployments 메뉴에서 'Redeploy' 클릭");
      return null;
    }
    return new GoogleGenAI({ apiKey });
  } catch (e) {
    console.error("❌ [Lumina Error] 환경 변수 접근 중 오류 발생:", e);
    return null;
  }
};

export async function analyzeDiaryEntry(content: string, mood: Mood): Promise<AIInsight | null> {
  const ai = getAI();
  if (!ai) return null;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `다음은 오늘의 일기 내용과 사용자가 선택한 기분입니다. 이 일기를 분석해서 JSON 형태로 응답해줘.
      
      일기 내용: "${content}"
      사용자가 선택한 기분: ${mood}

      반드시 다음 형식을 지켜줘:
      - moodAnalysis: 사용자의 감정 상태에 대한 깊이 있는 분석 (한국어)
      - summary: 일기의 핵심 내용을 1-2문장으로 요약 (한국어)
      - advice: 사용자에게 건네는 따뜻한 조언이나 질문 (한국어)
      - keywords: 일기에서 추출한 주요 키워드 리스트 (한국어)`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            moodAnalysis: { type: Type.STRING },
            summary: { type: Type.STRING },
            advice: { type: Type.STRING },
            keywords: {
              type: Type.ARRAY,
              items: { type: Type.STRING }
            }
          },
          required: ["moodAnalysis", "summary", "advice", "keywords"]
        }
      }
    });

    const text = response.text;
    if (!text) throw new Error("AI 응답 내용이 비어있습니다.");
    return JSON.parse(text.trim()) as AIInsight;
  } catch (error: any) {
    console.error("❌ [Gemini Analysis Error]:", error);
    if (error.message?.includes("API_KEY_INVALID")) {
      console.error("👉 원인: API 키가 유효하지 않습니다. 키 값을 다시 확인해주세요.");
    } else if (error.message?.includes("404")) {
      console.error("👉 원인: 모델을 찾을 수 없거나 API 경로가 잘못되었습니다.");
    }
    return null;
  }
}

export async function suggestCalendarEvent(content: string): Promise<{ summary: string, description: string } | null> {
  const ai = getAI();
  if (!ai) return null;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `다음 일기 내용에서 중요한 약속이나 일정을 추출해서 구글 캘린더 이벤트 형식으로 만들어줘: "${content}"`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: { type: Type.STRING, description: "이벤트 제목" },
            description: { type: Type.STRING, description: "이벤트 상세 내용" }
          },
          required: ["summary", "description"]
        }
      }
    });
    const text = response.text;
    if (!text) return null;
    return JSON.parse(text.trim());
  } catch (error) {
    console.error("❌ [Gemini Suggestion Error]:", error);
    return null;
  }
}
