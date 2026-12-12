"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowRight,
  Send,
  Loader2,
  CheckCircle2,
  XCircle,
  Clock,
  Handshake,
  Phone,
  MessageSquare,
  ExternalLink,
} from "lucide-react";
import { formatPrice } from "@/lib/utils";

export default function BookingChatPage() {
  const params = useParams();
  const router = useRouter();
  const bookingId = params?.id as string;

  const [user, setUser] = useState<any>(null);
  const [booking, setBooking] = useState<any>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [newMessage, setNewMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const fetchBooking = async () => {
    try {
      const [meRes, bookRes] = await Promise.all([
        fetch("/api/auth/me"),
        fetch(`/api/bookings/${bookingId}`),
      ]);
      const meData = await meRes.json();
      if (!meData.success || !meData.user) {
        router.replace(`/login?redirect=/bookings/${bookingId}`);
        return;
      }
      setUser(meData.user);

      const bookData = await bookRes.json();
      if (!bookData.success) {
        setError(bookData.error || "تعذر تحميل بيانات الحجز");
        return;
      }
      setBooking(bookData.booking);
      setMessages(bookData.booking.messages || []);
    } catch {
      setError("حدث خطأ أثناء الاتصال بالخادم");
    } finally {
      setLoading(false);
    }
  };

  const pollMessages = async () => {
    try {
      const res = await fetch(`/api/bookings/${bookingId}/messages`);
      const data = await res.json();
      if (data.success) {
        setMessages((prev) => {
          if (data.messages.length !== prev.length) {
            setTimeout(scrollToBottom, 100);
          }
          return data.messages;
        });
        if (data.status && booking && data.status !== booking.status) {
          setBooking((b: any) => (b ? { ...b, status: data.status } : b));
        }
      }
    } catch {}
  };

  useEffect(() => {
    if (!bookingId) return;
    fetchBooking();
    const interval = setInterval(pollMessages, 3000);
    return () => clearInterval(interval);
  }, [bookingId]);

  useEffect(() => {
    scrollToBottom();
  }, [messages.length]);

  const handleAction = async (action: "APPROVE" | "REJECT" | "CONFIRM" | "CANCEL", markPropertyRented = false) => {
    setActionLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/bookings/${bookingId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, markPropertyRented }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "فشل تنفيذ الإجراء");
      }
      await fetchBooking();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const content = newMessage.trim();
    if (!content || sending) return;

    setSending(true);
    setNewMessage("");
    try {
      const res = await fetch(`/api/bookings/${bookingId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content }),
      });
      const data = await res.json();
      if (data.success && data.message) {
        setMessages((prev) => [...prev, data.message]);
        setTimeout(scrollToBottom, 50);
      } else if (!data.success) {
        setError(data.error || "فشل إرسال الرسالة");
      }
    } catch {
      setError("تعذر إرسال الرسالة");
    } finally {
      setSending(false);
    }
  };

  if (loading) {
    return (
      <div className="py-24 flex flex-col items-center justify-center gap-3 text-slate-400">
        <Loader2 className="w-8 h-8 animate-spin text-brand-700" />
        <span className="text-xs font-bold">جاري فتح غرفة التفاوض...</span>
      </div>
    );
  }

  if (!booking) {
    return (
      <div className="max-w-md mx-auto py-16 text-center space-y-3">
        <p className="text-sm font-bold text-red-600">{error || "الحجز غير موجود"}</p>
        <Link href="/bookings" className="text-xs font-bold text-brand-800 hover:underline">
          العودة إلى الحجوزات
        </Link>
      </div>
    );
  }

  const isLandlord = user?.id === booking.landlordId;
  const otherUser = isLandlord ? booking.tenant : booking.landlord;
  const cover = booking.property?.images?.[0]?.url || "/logo.png";
  const isClosed = booking.status === "REJECTED" || booking.status === "CANCELLED";

  return (
    <div className="max-w-2xl mx-auto flex flex-col h-[calc(100vh-140px)] min-h-[540px] bg-white rounded-3xl border border-slate-200/90 shadow-sm overflow-hidden">
      {/* Top Bar */}
      <div className="p-4 border-b border-slate-100 bg-slate-50/80 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/bookings"
            className="p-2 rounded-xl bg-white border border-slate-200 text-slate-600 hover:text-brand-800 transition shrink-0"
          >
            <ArrowRight className="w-4 h-4" />
          </Link>
          <img
            src={cover}
            alt={booking.property?.title}
            className="w-11 h-11 rounded-xl object-cover border border-slate-200 shrink-0"
          />
          <div className="min-w-0">
            <Link
              href={`/properties/${booking.property?.id}`}
              className="font-extrabold text-sm text-slate-900 hover:text-brand-800 truncate flex items-center gap-1"
            >
              <span className="truncate">{booking.property?.title}</span>
              <ExternalLink className="w-3 h-3 shrink-0 text-slate-400" />
            </Link>
            <p className="text-[11px] text-slate-500 font-semibold truncate">
              {isLandlord ? `المستأجر: ${otherUser?.name}` : `المالك: ${otherUser?.name}`} •{" "}
              <span className="text-brand-800 font-bold">
                {formatPrice(booking.property?.price || 0, booking.property?.currency || "SDG")}
              </span>
            </p>
          </div>
        </div>

        {otherUser?.phone && booking.status !== "PENDING" && (
          <a
            href={`tel:+${otherUser.phone.replace(/\D/g, "")}`}
            className="p-2.5 rounded-xl bg-brand-800 hover:bg-brand-700 text-white shadow-sm transition shrink-0"
            title="اتصال هاتفي"
          >
            <Phone className="w-4 h-4" />
          </a>
        )}
      </div>

      {/* Booking Info & Action Banner */}
      <div className="px-4 py-3 bg-brand-50/70 border-b border-brand-200/70 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2 font-bold text-slate-700">
            {booking.checkInDate && <span>📅 الوصول: {booking.checkInDate}</span>}
            {booking.duration && <span>• ⏱️ المدة: {booking.duration}</span>}
          </div>

          <span className="text-[11px] font-extrabold px-2.5 py-1 rounded-lg bg-white border border-brand-200 text-brand-800">
            {booking.status === "PENDING" && "⏳ بانتظار موافقة المالك"}
            {booking.status === "NEGOTIATING" && "💬 جاري التفاوض"}
            {booking.status === "CONFIRMED" && "✅ تم تأكيد الحجز"}
            {booking.status === "REJECTED" && "❌ مرفوض"}
            {booking.status === "CANCELLED" && "🚫 ملغي"}
          </span>
        </div>

        {booking.notes && (
          <p className="text-[11px] text-slate-600 bg-white/80 px-3 py-1.5 rounded-xl border border-slate-200/70">
            ملاحظة المستأجر: {booking.notes}
          </p>
        )}

        {/* Landlord Action Controls */}
        {isLandlord && booking.status === "PENDING" && (
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              disabled={actionLoading}
              onClick={() => handleAction("APPROVE")}
              className="flex-1 py-2.5 px-3 bg-brand-800 hover:bg-brand-700 text-white rounded-xl text-xs font-extrabold shadow-sm transition flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4 text-brand-400" />
              <span>موافقة والذهاب للتفاوض</span>
            </button>
            <button
              type="button"
              disabled={actionLoading}
              onClick={() => handleAction("REJECT")}
              className="py-2.5 px-4 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1 cursor-pointer"
            >
              <XCircle className="w-4 h-4" />
              <span>رفض</span>
            </button>
          </div>
        )}

        {isLandlord && booking.status === "NEGOTIATING" && (
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              disabled={actionLoading}
              onClick={() => handleAction("CONFIRM", true)}
              className="flex-1 py-2.5 px-3 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-extrabold shadow-sm transition flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Handshake className="w-4 h-4" />
              <span>تأكيد إتمام الحجز (تم التأجير)</span>
            </button>
            <button
              type="button"
              disabled={actionLoading}
              onClick={() => handleAction("CANCEL")}
              className="py-2.5 px-3 bg-white hover:bg-slate-100 text-slate-600 border border-slate-200 rounded-xl text-xs font-bold transition cursor-pointer"
            >
              إلغاء
            </button>
          </div>
        )}
      </div>

      {error && (
        <div className="px-4 py-2 bg-red-50 border-b border-red-200 text-red-700 text-xs font-bold">
          {error}
        </div>
      )}

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/40">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center text-slate-400 space-y-2 py-8">
            <MessageSquare className="w-10 h-10 stroke-[1.3]" />
            <p className="text-xs font-bold">
              {booking.status === "PENDING"
                ? isLandlord
                  ? "اضغط على «موافقة والذهاب للتفاوض» لبدء المحادثة أو أرسل رسالة مباشرة."
                  : "تم إرسال طلبك! سيصلك إشعار فوري فور موافقة المالك، ويمكنك ترك رسالة هنا."
                : "ابدأ المحادثة والاتفاق على تفاصيل المعاينة والاستلام."}
            </p>
          </div>
        ) : (
          messages.map((msg) => {
            const isMine = msg.senderId === user?.id;
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isMine ? "items-start" : "items-end"}`}
              >
                <div
                  className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed shadow-xs ${
                    isMine
                      ? "bg-brand-800 text-white rounded-tr-sm"
                      : "bg-white text-slate-800 border border-slate-200 rounded-tl-sm"
                  }`}
                >
                  {!isMine && (
                    <span className="block text-[10px] font-bold text-brand-700 mb-0.5">
                      {msg.sender?.name}
                    </span>
                  )}
                  <p className="whitespace-pre-wrap font-medium">{msg.content}</p>
                  <span
                    className={`block text-[9px] mt-1 ${
                      isMine ? "text-brand-200" : "text-slate-400"
                    }`}
                  >
                    {new Date(msg.createdAt).toLocaleTimeString("ar-SD", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Chat Input */}
      {isClosed ? (
        <div className="p-3 bg-slate-100 border-t border-slate-200 text-center text-xs font-bold text-slate-500">
          تم إغلاق هذا الحجز ولا يمكن إرسال رسائل إضافية.
        </div>
      ) : (
        <form
          onSubmit={handleSendMessage}
          className="p-3 bg-white border-t border-slate-200 flex items-center gap-2"
        >
          <input
            type="text"
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            placeholder="اكتب رسالتك للتفاوض هنا..."
            className="flex-1 bg-slate-50 border border-slate-200 py-2.5 px-4 rounded-2xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-brand-700 focus:bg-white transition"
          />
          <button
            type="submit"
            disabled={sending || !newMessage.trim()}
            className="p-3 bg-brand-800 hover:bg-brand-700 text-white rounded-2xl shadow-sm transition cursor-pointer disabled:opacity-50"
            aria-label="إرسال"
          >
            {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          </button>
        </form>
      )}
    </div>
  );
}
