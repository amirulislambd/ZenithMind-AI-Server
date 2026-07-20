export function cleanVoiceText(rawText: string): string {
    if (!rawText) return '';
  
    // Remember whether this chunk had leading/trailing whitespace BEFORE
    // cleaning strips it. Streaming tokens from Groq usually look like
    // " there", " how", " are" — the leading space is what separates it
    // from the previous chunk. If we .trim() each chunk independently,
    // every word ends up glued to the next one once the frontend
    // concatenates chunks back-to-back.
    const hadLeadingSpace = /^\s/.test(rawText);
    const hadTrailingSpace = /\s$/.test(rawText);
  
    const cleaned = rawText
      .replace(/```[\s\S]*?```/g, ' ')
      .replace(/```/g, ' ')
      .replace(/#{1,6}\s*/g, '')
      .replace(/^\s*[-*+]\s+/gm, '')
      .replace(/^\s*\d+\.\s+/gm, '')
      .replace(/\*\*(.*?)\*\*/g, '$1')
      .replace(/\*(.*?)\*/g, '$1')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/^\s*[-|]+\s*$/gm, '')
      .replace(/\s*\|\s*/g, ' ')
      .replace(/\s+/g, ' ')
      // Keep letters/numbers/punctuation/spacing, Bengali & Arabic blocks,
      // AND emoji (\p{Extended_Pictographic}) plus the invisible characters
      // that glue emoji sequences together (ZWJ, variation selector, skin
      // tone modifiers). Emojis are silently ignored by speech synthesis
      // engines anyway, so it's safe to keep them for both voice and the
      // on-screen chat text (this same cleaned string is what the frontend
      // displays in the chat bubble).
      .replace(
        /[^\p{L}\p{N}\p{P}\p{Z}\p{Extended_Pictographic}\p{Emoji_Modifier}\u200D\uFE0F\u0600-\u06FF\u0980-\u09FF]/gu,
        '',
      )
      .trim();
  
    if (!cleaned) return '';
  
    // Re-attach a single space on whichever side originally had one, so
    // word boundaries survive when the frontend joins chunks together.
    return `${hadLeadingSpace ? ' ' : ''}${cleaned}${hadTrailingSpace ? ' ' : ''}`;
  }
  
  export function detectSpokenLanguage(text: string): string {
    const normalized = text || '';
  
    if (/[\u0980-\u09FF]/.test(normalized)) return 'bn';
    if (/[\u0600-\u06FF]/.test(normalized)) return 'ar';
  
    return 'en';
  }
  
  export function buildVoiceMetadata(text: string) {
    const cleaned = cleanVoiceText(text);
  
    return {
      text: cleaned,
      language: detectSpokenLanguage(cleaned),
      isSpoken: true,
    };
  }