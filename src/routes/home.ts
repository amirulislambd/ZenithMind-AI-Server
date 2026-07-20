import { Router, Response } from "express";
import { getCollections } from "../lib/mongodb";

const router = Router();

router.get("/home/content", async (_req, res: Response) => {
  try {
    const collections = await getCollections();
    const featuredItems = await collections.items
      .find({ status: "active" })
      .sort({ createdAt: -1 })
      .limit(4)
      .toArray();

    const payload = {
      hero: {
        eyebrow: "Cognitive wellness meets AI",
        title: "Understand pressure before it turns into burnout.",
        description:
          "ZenithMind AI turns daily wellbeing signals into calm, actionable guidance for people and organizations that cannot afford slow recovery.",
      },
      features: [
        {
          title: "Real-time Burnout Index",
          description:
            "Track cognitive strain, recovery gaps, and stress volatility as they evolve through the day.",
          icon: "Activity",
        },
        {
          title: "AI Therapist Chat",
          description:
            "Receive calm, evidence-informed guidance that helps you reset before pressure turns into exhaustion.",
          icon: "BrainCog",
        },
        {
          title: "Smart Wearable Sync",
          description:
            "Bring sleep, heart-rate, and recovery signals into one place for clearer decision-making.",
          icon: "Sparkles",
        },
        {
          title: "Private Recovery Plans",
          description:
            "Build targeted rituals around focus, rest, and emotional balance without exposing your data.",
          icon: "ShieldCheck",
        },
      ],
      categories: [
        {
          name: "Stress Relief",
          slug: "stress-relief",
          description: "Gentle reset routines for overwhelmed days and emotional overload.",
        },
        {
          name: "Sleep Optimization",
          slug: "sleep-optimization",
          description: "Recovery tools and evening rituals built to restore energy reliably.",
        },
        {
          name: "Executive Recovery",
          slug: "executive-recovery",
          description: "Structured support for leaders managing pressure, deadlines, and ambiguity.",
        },
        {
          name: "Focus Boost",
          slug: "focus-boost",
          description: "Clarity systems that cut distraction and sustain attention with intention.",
        },
      ],
      stats: [
        { label: "Active minds tracked", value: 18400, suffix: "+" },
        { label: "Burnout reduced", value: 41, suffix: "%" },
        { label: "Certified therapists joined", value: 132, suffix: "+" },
        { label: "Weekly check-ins", value: 96000, suffix: "+" },
      ],
      testimonials: [
        {
          name: "Mina Alvarez",
          role: "Tech Lead, Northstar Labs",
          quote:
            "The burnout signals are so clear now that we can intervene early instead of reacting after people hit a wall.",
        },
        {
          name: "Daniel Brooks",
          role: "HR Director, Meridian Health",
          quote:
            "Our managers finally have a language for wellbeing that is practical, private, and genuinely useful.",
        },
        {
          name: "Sofia Chen",
          role: "Founder, Brightline Studio",
          quote:
            "The daily checkpoints helped me recover faster without turning self-care into another task on my list.",
        },
      ],
      faq: [
        {
          question: "How does ZenithMind AI protect my personal wellbeing data?",
          answer:
            "Your recordings, check-ins, and recovery notes stay private by default. We use encrypted storage practices and give you control over what is shared with your care team or organization.",
        },
        {
          question: "Can the AI really be trusted for health guidance?",
          answer:
            "The assistant is designed to support reflection and coaching, not replace licensed clinical judgment. It can surface patterns and suggest next steps, while human professionals remain part of the process.",
        },
        {
          question: "Do doctors and therapists participate in the platform?",
          answer:
            "Yes. Certified clinicians can review insights, contribute care plans, and collaborate with users when they opt in to professional support.",
        },
        {
          question: "Is the platform suitable for high-performing teams?",
          answer:
            "Absolutely. The system is built for organizations that want healthier work patterns without compromising privacy, clarity, or operational flexibility.",
        },
        {
          question: "What happens if I want to stop using it?",
          answer:
            "You can export your notes and deactivate the account at any time. We make it easy to pause or leave without losing the context you already built.",
        },
      ],
      highlight: {
        eyebrow: "Agentic AI, elevated",
        title: "Meet the two AI companions that make recovery proactive instead of reactive.",
        description:
          "The conversational guide helps you think clearly in the moment, while the file analyzer turns complex wellness data into practical next steps.",
        ctaLabel: "Launch AI Space",
        ctaHref: "/dashboard",
        cards: [
          {
            title: "AI Conversational Guide",
            description: "Adaptive coaching for stress, focus, and recovery planning.",
            icon: "Brain",
          },
          {
            title: "File Data Analyzer",
            description: "Find patterns in CSV and wellness exports without needing a spreadsheet expert.",
            icon: "FileSearch",
          },
        ],
      },
      newsletter: {
        eyebrow: "Join ZenithCircle",
        title: "Receive practical recovery insights before your calendar gets crowded.",
        description:
          "Get thoughtful reflections on burnout prevention, focus, and sustainable performance delivered with clarity.",
        placeholder: "you@company.com",
        buttonLabel: "Join ZenithCircle",
        successMessage: "You're on the list. Expect thoughtful recovery updates soon.",
      },
      featuredItems: featuredItems.map((item) => ({
        _id: item._id?.toString?.() ?? "",
        title: item.title,
        imageUrl: item.imageUrl,
        shortDescription: item.shortDescription,
        fullDescription: item.fullDescription,
        price: item.price,
        date: item.createdAt ? new Date(item.createdAt).toISOString().slice(0, 10) : "",
        rating: item.rating ?? 4.6,
        location: item.location ?? "Remote",
        category: item.category ?? "focus-boost",
      })),
    };

    return res.json({ success: true, data: payload });
  } catch (error: any) {
    console.error("Failed to load home content", error);
    return res.status(500).json({ success: false, error: error.message || "Internal server error" });
  }
});

export default router;
