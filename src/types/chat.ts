export interface IChatMessage {
    role: 'user' | 'model';
    content: string;
    timestamp: Date;
  }
  
  export interface IChatSession {
    userId: string;
    messages: IChatMessage[];
  }