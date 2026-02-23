"use client";
import { useState, useRef, useEffect } from "react";

export default function Home() {
    const [messages, setMessages] = useState([]);
    const [input, setInput] = useState("");
    const [isLoading, setIsLoading] = useState(false);
    const bottomRef = useRef(null);

    useEffect(() => {
        // Auto-scroll to bottom on new messages
        bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages, isLoading]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!input.trim() || isLoading) return;

        const userMessage = input.trim();
        setInput("");
        setMessages((prev) => [...prev, { id: Date.now(), role: "user", content: userMessage }]);
        setIsLoading(true);

        try {
            const apiUrl = process.env.NEXT_PUBLIC_AGENT_API_URL || "http://localhost:4000";
            const apiKey = process.env.NEXT_PUBLIC_AGENT_API_KEY;
            const headers = { "Content-Type": "application/json" };
            if (apiKey) headers["Authorization"] = `Bearer ${apiKey}`;

            const res = await fetch(`${apiUrl.replace(/\/$/, "")}/agent`, {
                method: "POST",
                headers,
                body: JSON.stringify({ prompt: userMessage })
            });

            if (!res.ok) throw new Error("Network response was not ok");

            const reader = res.body.getReader();
            const decoder = new TextDecoder();

            let currentAgentMsg = { id: Date.now() + 1, role: "agent", content: "", isTool: false };
            setMessages((prev) => [...prev, currentAgentMsg]);

            while (true) {
                const { value, done } = await reader.read();
                if (done) break;

                const chunk = decoder.decode(value, { stream: true });
                // The endpoint emits ndjson, separated by newlines
                const lines = chunk.split('\n').filter(l => l.trim() !== "");

                for (const line of lines) {
                    try {
                        const data = JSON.parse(line);

                        // Handle bridge format: { type: "event", msg } or { type: "error" } or { type: "done" }
                        const event = data.type === "event" ? data.msg : data;

                        if (data.type === "error") {
                            setMessages((prev) => [...prev, { id: Date.now(), role: "agent", content: `Error: ${data.error}`, isTool: false }]);
                            continue;
                        }
                        if (data.type === "done") continue;

                        // Messages API: { type: "text", text }
                        if (data.type === "text" && typeof data.text === "string") {
                            setMessages((prev) => {
                                const newMsgs = [...prev];
                                const last = newMsgs[newMsgs.length - 1];
                                if (last && last.role === "agent" && !last.isTool) last.content += data.text;
                                else newMsgs.push({ id: Date.now(), role: "agent", content: data.text, isTool: false });
                                return newMsgs;
                            });
                            continue;
                        }

                        // Handle bridge format: { type: "event", msg } (legacy)
                        if (event && (event.type === "message" || event.type === "text" || event.type === "assistant" || event.type === "result" || typeof event === "string")) {
                            let textChunk = "";
                            if (typeof event === "string") {
                                textChunk = event;
                            } else if (event.type === "assistant" && event.message && Array.isArray(event.message.content)) {
                                textChunk = event.message.content.map(c => c.text).join("");
                            } else if (event.type === "result" && event.subtype === "success") {
                                textChunk = event.result || "";
                            } else if (event.result && typeof event.result === "string") {
                                textChunk = event.result;
                            } else if (Array.isArray(event.content)) {
                                textChunk = event.content.map(c => c?.text).filter(Boolean).join("");
                            } else {
                                textChunk = event.result || event.content || event.message || "";
                            }

                            if (textChunk && typeof textChunk === "string") {
                                setMessages((prev) => {
                                    const newMsgs = [...prev];
                                    const last = newMsgs[newMsgs.length - 1];
                                    if (last && last.role === "agent" && !last.isTool) {
                                        if (last.content !== textChunk) last.content += textChunk;
                                    } else {
                                        newMsgs.push({ id: Date.now(), role: "agent", content: textChunk, isTool: false });
                                    }
                                    return newMsgs;
                                });
                            }
                        } else if (event && (event.type === "tool" || event.type === "system")) {
                            const info = event.message || event.result || JSON.stringify(event);
                            setMessages((prev) => [...prev, { id: Date.now() + Math.random(), role: "agent", content: info, isTool: true }]);
                        }
                    } catch (e) {
                        console.error("Failed to parse ndjson line", line, e);
                    }
                }
            }
        } catch (error) {
            console.error(error);
            setMessages((prev) => [...prev, { id: Date.now(), role: "agent", content: "Error connecting to the agent bridge." }]);
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="chat-container">
            <div className="chat-header">
                <div>
                    <h1>Claude Local Developer Agent</h1>
                    <span style={{ fontSize: "0.85em", color: "var(--text-secondary)", marginTop: "4px", display: "block" }}>
                        API: <strong style={{ color: "var(--accent-hover)", userSelect: "all" }}>{process.env.NEXT_PUBLIC_AGENT_API_URL || "http://localhost:4000"}/agent</strong>
                    </span>
                </div>
            </div>

            <div className="messages">
                {messages.length === 0 ? (
                    <div className="message agent">
                        Hello! I'm Claude running locally on your Electron bridge. How can I help you today?
                    </div>
                ) : null}

                {messages.map((m) => (
                    <div key={m.id} className={m.isTool ? "tool-run" : `message ${m.role}`}>
                        {m.isTool ? `> ${m.content}` : m.content}
                    </div>
                ))}

                {isLoading && (
                    <div className="message agent" style={{ padding: "12px 16px", minWidth: "60px" }}>
                        <div className="typing-indicator">
                            <span></span><span></span><span></span>
                        </div>
                    </div>
                )}
                <div ref={bottomRef} />
            </div>

            <div className="input-area">
                <form onSubmit={handleSubmit}>
                    <input
                        type="text"
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        placeholder="Tell Claude to build something..."
                        disabled={isLoading}
                        autoFocus
                    />
                    <button type="submit" disabled={isLoading || !input.trim()}>
                        Send
                    </button>
                </form>
            </div>
        </div>
    );
}
