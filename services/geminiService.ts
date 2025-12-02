import { GoogleGenAI, Type } from "@google/genai";
import { BoundingBox } from "../types";

// Initialize the API client
// Note: process.env.API_KEY is assumed to be available in the environment
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

const getCleanBase64 = (imageBase64: string) => {
  return imageBase64.replace(/^data:image\/(png|jpeg|jpg);base64,/, "");
};

export const generateCaptionSuggestions = async (imageBase64: string): Promise<string[]> => {
  try {
    const cleanBase64 = getCleanBase64(imageBase64);
    const model = "gemini-2.5-flash";
    
    const prompt = `
      你是一个幽默的微信表情包创作者。
      分析这张图片中的人物表情、动作或氛围。
      生成4个简短、搞笑、有梗的中文表情包配文。
      
      要求：
      1. 必须是中文。
      2. 简短有力（最好4个字以内，最多不超过8个字）。
      3. 风格可以是：自嘲、打工人、阴阳怪气、可爱或网络热梗。
      4. 只返回文案列表。
    `;

    const response = await ai.models.generateContent({
      model: model,
      contents: {
        parts: [
          { inlineData: { mimeType: "image/png", data: cleanBase64 } },
          { text: prompt }
        ]
      },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            captions: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "4个搞笑的中文表情包文案"
            }
          }
        }
      }
    });

    const jsonText = response.text;
    if (!jsonText) return ["这就去", "笑死", "无语", "确实"];

    const result = JSON.parse(jsonText);
    return result.captions || ["生成失败", "重试一下"];

  } catch (error) {
    console.error("Gemini Caption Error:", error);
    return ["绝了", "这就去", "好耶", "我不理解"];
  }
};

export const detectMainSubject = async (imageBase64: string): Promise<BoundingBox | null> => {
  try {
    const cleanBase64 = getCleanBase64(imageBase64);
    const model = "gemini-2.5-flash";

    const prompt = `
      Detect the bounding box of the main face or the most salient subject in this image.
      Return the coordinates normalized from 0 to 1000.
      If there are multiple people, choose the most prominent one.
    `;

    const response = await ai.models.generateContent({
      model: model,
      contents: {
        parts: [
          { inlineData: { mimeType: "image/png", data: cleanBase64 } },
          { text: prompt }
        ]
      },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            ymin: { type: Type.INTEGER },
            xmin: { type: Type.INTEGER },
            ymax: { type: Type.INTEGER },
            xmax: { type: Type.INTEGER },
          }
        }
      }
    });

    const result = JSON.parse(response.text || "{}");
    if (result.ymin !== undefined) {
      // Normalize to 0-1
      return {
        ymin: result.ymin / 1000,
        xmin: result.xmin / 1000,
        ymax: result.ymax / 1000,
        xmax: result.xmax / 1000,
      };
    }
    return null;
  } catch (error) {
    console.error("Gemini Detect Error:", error);
    return null;
  }
};

export const suggestEmojis = async (imageBase64: string): Promise<string[]> => {
  try {
    const cleanBase64 = getCleanBase64(imageBase64);
    const model = "gemini-2.5-flash";
    
    const prompt = `
      Analyze the emotion and context of this image.
      Suggest 5 single emojis that best represent this meme.
      Examples: 🌚, 🤡, 😅, 😡, 😭, 💅, 🚬.
      Return only the array of emojis.
    `;

    const response = await ai.models.generateContent({
      model: model,
      contents: {
        parts: [
          { inlineData: { mimeType: "image/png", data: cleanBase64 } },
          { text: prompt }
        ]
      },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            emojis: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            }
          }
        }
      }
    });

    const result = JSON.parse(response.text || "{}");
    return result.emojis || ["😅", "🌚", "❓", "🤡"];
  } catch (error) {
    console.error("Gemini Emoji Error:", error);
    return ["😅", "🌚", "❓", "🤡"];
  }
};