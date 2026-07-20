export interface AgentStep {
  title: string;
  detail: string;
}

export interface AgentResult {
  content: string;
  plan: AgentStep[];
  suggestions: string[];
  goalReached: boolean;
}

export class RuleBasedAgent {
  processMessage(message: string): AgentResult {
    const text = (message || '').trim().toLowerCase();

    if (!text || text.length < 3) {
      return {
        content: 'I can help, but I need a bit more detail. What is the main challenge you want to solve right now? My goal is to turn that challenge into one clear next action.',
        plan: [
          { title: 'Clarify the goal', detail: 'Ask the user to describe the problem in one sentence.' },
          { title: 'Define the next action', detail: 'Turn the problem into one immediate action.' },
          { title: 'Check progress', detail: 'Ask whether the user wants to continue after the first step.' }
        ],
        suggestions: ['Describe the challenge in one sentence', 'Share what feels hardest right now', 'Pick one small action to start with'],
        goalReached: false
      };
    }

    if (text.includes('burnout') || text.includes('stress') || text.includes('focus') || text.includes('overwhelm')) {
      return {
        content: 'You seem to be dealing with burnout or mental overload. I will help you reduce pressure and regain focus with a calm, structured plan.',
        plan: [
          { title: 'Stabilize your energy', detail: 'Pause for 5 minutes and breathe slowly.' },
          { title: 'Reduce task load', detail: 'Choose the top 1 priority and ignore the rest for now.' },
          { title: 'Create a recovery loop', detail: 'Take a short walk, drink water, and reset your attention.' }
        ],
        suggestions: ['Do a 5-minute breathing reset', 'Write down your top task', 'Take a short walk outside'],
        goalReached: true
      };
    }

    if (text === 'help' || text === 'hi' || text === 'hello') {
      return {
        content: 'I can help with that. Tell me a little more about what you want to solve, and I will turn it into a clear next step that moves you forward.',
        plan: [
          { title: 'Clarify the goal', detail: 'Ask the user for a bit more detail about the problem.' },
          { title: 'Define the next action', detail: 'Turn the issue into one small action.' },
          { title: 'Check progress', detail: 'Ask whether the user wants to continue after the first step.' }
        ],
        suggestions: ['Describe the challenge in one sentence', 'Share what feels hardest right now', 'Pick one small action to start with'],
        goalReached: false
      };
    }

    return {
      content: 'I can help you move forward step by step. Tell me the challenge you want to solve and I will turn it into a practical plan.',
      plan: [
        { title: 'Understand the goal', detail: 'Identify what the user wants to achieve.' },
        { title: 'Create a small action plan', detail: 'Convert the goal into three manageable steps.' },
        { title: 'Support progress', detail: 'Offer a simple next action to begin now.' }
      ],
      suggestions: ['Break the task into smaller parts', 'Set a 15-minute timer', 'Review progress once you finish'],
      goalReached: true
    };
  }
}
