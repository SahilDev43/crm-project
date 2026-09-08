import { useEffect, useRef, useState } from 'react'
import { Bot, Loader2, MessageCircle, Send, X } from 'lucide-react'

import { askAi, type AnswerSource } from '../api/chat'

interface ChatMessage {
    id: number
    role: 'user' | 'assistant'
    text: string
    error?: boolean
    source?: AnswerSource
}

const WELCOME: ChatMessage = {
    id: 0,
    role: 'assistant',
    text: 'Hi! I\'m your CRM assistant. Ask me anything.',
}

function ChatWidget() {
    const [open, setOpen] = useState(false)
    const [messages, setMessages] = useState<ChatMessage[]>([WELCOME])
    const [input, setInput] = useState('')
    const [sending, setSending] = useState(false)
    const [unread, setUnread] = useState(0)

    const scrollRef = useRef<HTMLDivElement>(null)
    const inputRef = useRef<HTMLInputElement>(null)

    /* Keep the latest `open` value readable from the async send() closure. */
    const openRef = useRef(open)
    openRef.current = open

    /* Count assistant replies that land while the panel is closed. */
    const noteAssistantReply = () => {
        if (!openRef.current) {
            setUnread((count) => count + 1)
        }
    }

    useEffect(() => {
        scrollRef.current?.scrollTo({
            top: scrollRef.current.scrollHeight,
            behavior: 'smooth',
        })
    }, [messages, open])

    useEffect(() => {
        if (open) {
            inputRef.current?.focus()
            setUnread(0)
        }
    }, [open])

    const send = async () => {
        const question = input.trim()

        if (!question || sending) {
            return
        }

        const userMessage: ChatMessage = {
            id: Date.now(),
            role: 'user',
            text: question,
        }

        setMessages((prev) => [...prev, userMessage])
        setInput('')
        setSending(true)

        try {
            const answer = await askAi(question)

            setMessages((prev) => [
                ...prev,
                {
                    id: Date.now() + 1,
                    role: 'assistant',
                    text: answer.text,
                    source: answer.source,
                },
            ])
            noteAssistantReply()
        } catch (error) {
            const text =
                error instanceof Error
                    ? error.message
                    : 'Something went wrong.'

            setMessages((prev) => [
                ...prev,
                {
                    id: Date.now() + 1,
                    role: 'assistant',
                    text,
                    error: true,
                },
            ])
            noteAssistantReply()
        } finally {
            setSending(false)
        }
    }

    const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
        if (event.key === 'Enter' && !event.shiftKey) {
            event.preventDefault()
            void send()
        }
    }

    return (
        <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end">

            {open && (
                <div className="mb-3 flex h-[32rem] w-[22rem] max-w-[calc(100vw-3rem)] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">

                    <div className="flex items-center justify-between bg-indigo-600 px-4 py-3 text-white">
                        <div className="flex items-center gap-2">
                            <Bot className="h-5 w-5" />
                            <span className="text-sm font-semibold">
                                CRM Assistant
                            </span>
                        </div>

                        <button
                            type="button"
                            onClick={() => setOpen(false)}
                            className="rounded-lg p-1 transition hover:bg-white/20"
                            aria-label="Close chat"
                        >
                            <X className="h-4 w-4" />
                        </button>
                    </div>

                    <div
                        ref={scrollRef}
                        className="flex-1 space-y-3 overflow-y-auto bg-slate-50 p-4"
                    >
                        {messages.map((message) => (
                            <div
                                key={message.id}
                                className={
                                    message.role === 'user'
                                        ? 'flex flex-col items-end'
                                        : 'flex flex-col items-start'
                                }
                            >
                                <div
                                    className={[
                                        'max-w-[80%] whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm',
                                        message.role === 'user'
                                            ? 'rounded-br-sm bg-indigo-600 text-white'
                                            : message.error
                                              ? 'rounded-bl-sm bg-rose-50 text-rose-700'
                                              : 'rounded-bl-sm bg-white text-slate-700 shadow-sm',
                                    ].join(' ')}
                                >
                                    {message.text}
                                </div>

                                {message.source === 'crm' && (
                                    <span className="mt-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-700">
                                        Live CRM data
                                    </span>
                                )}
                            </div>
                        ))}

                        {sending && (
                            <div className="flex justify-start">
                                <div className="flex items-center gap-2 rounded-2xl rounded-bl-sm bg-white px-3 py-2 text-sm text-slate-400 shadow-sm">
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                    Thinking...
                                </div>
                            </div>
                        )}
                    </div>

                    <div className="flex items-center gap-2 border-t border-slate-200 bg-white p-3">
                        <input
                            ref={inputRef}
                            value={input}
                            onChange={(event) => setInput(event.target.value)}
                            onKeyDown={onKeyDown}
                            placeholder="Type a message..."
                            className="min-w-0 flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
                        />

                        <button
                            type="button"
                            onClick={() => void send()}
                            disabled={!input.trim() || sending}
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-40"
                            aria-label="Send message"
                        >
                            <Send className="h-4 w-4" />
                        </button>
                    </div>
                </div>
            )}

            <button
                type="button"
                onClick={() => setOpen((value) => !value)}
                className="relative flex h-14 w-14 items-center justify-center rounded-full bg-indigo-600 text-white shadow-lg transition hover:bg-indigo-700 hover:shadow-xl"
                aria-label={
                    open
                        ? 'Close chat'
                        : unread > 0
                          ? `Open chat, ${unread} new message${unread > 1 ? 's' : ''}`
                          : 'Open chat'
                }
            >
                {open ? (
                    <X className="h-6 w-6" />
                ) : (
                    <MessageCircle className="h-6 w-6" />
                )}

                {!open && unread > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-5 min-w-[1.25rem] items-center justify-center rounded-full border-2 border-white bg-rose-500 px-1 text-xs font-bold leading-none text-white">
                        {unread > 9 ? '9+' : unread}
                    </span>
                )}
            </button>
        </div>
    )
}

export default ChatWidget
