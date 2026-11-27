import React, { useEffect, useState } from 'react';
import { supabase } from './supabaseClient.js';
import { Check, KeyRound, RefreshCw, ShieldCheck, X, Mail } from 'lucide-react';

export default function AdminPanel() {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [admin, setAdmin] = useState(false);
  const [items, setItems] = useState([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [resetMode, setResetMode] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [emailCodeMode, setEmailCodeMode] = useState(false);
  const [emailCode, setEmailCode] = useState('');

  const refresh = async () => {
    if (!supabase) return;
    setBusy(true);
    setNotice('');
    const { data: { user } } = await supabase.auth.getUser();
    const allowed = user?.app_metadata?.role === 'admin';
    setAdmin(allowed);
    if (!allowed) {
      setItems([]);
      setBusy(false);
      setNotice(user && !user.is_anonymous ? 'هذا الحساب ليس لديه صلاحية المشرف.' : 'سجّل الدخول بحساب المشرف.');
      return;
    }
    const { data, error } = await supabase.from('listings')
      .select('id,title,city,district,price,type,purpose,beds,baths,area,image,created_at')
      .eq('status', 'pending').order('created_at', { ascending: true }).limit(100);
    if (error) setNotice('تعذر تحميل الإعلانات. تحقق من صلاحيات قاعدة البيانات.');
    else setItems(data || []);
    setBusy(false);
  };

  useEffect(() => {
    if (open && !resetMode && !emailCodeMode) refresh();
  }, [open, resetMode, emailCodeMode]);

  useEffect(() => {
    if (!supabase) return;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') {
        setOpen(true);
        setResetMode(true);
        setNotice('أنشئ كلمة مرور جديدة لإكمال دخول المشرف.');
      }
      if (event === 'SIGNED_IN') {
        setOpen(true);
        setResetMode(false);
        setEmailCodeMode(false);
        setEmailCode('');
        setPassword('');
      }
    });
    return () => subscription.unsubscribe();
  }, []);

  const signIn = async (event) => {
    event.preventDefault();
    if (!supabase) return setNotice('إعدادات Supabase غير متاحة.');
    setBusy(true);
    setNotice('');
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (error) { setPassword(''); return setNotice('بيانات الدخول غير صحيحة. استخدم رابط الدخول إلى البريد إذا أردت إبقاء كلمة المرور.'); }
    setPassword('');
    await refresh();
  };

  const requestMagicLink = async () => {
    if (!supabase) return setNotice('إعدادات Supabase غير متاحة.');
    if (!email.trim()) return setNotice('أدخل بريد المشرف أولاً.');
    setBusy(true);
    setNotice('');
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: {
        shouldCreateUser: false,
        emailRedirectTo: window.location.origin + '/',
      },
    });
    setBusy(false);
    if (error) return setNotice('تعذر إرسال رمز الدخول. انتظر قليلاً ثم حاول مجدداً، وتأكد من البريد.');
    setEmailCodeMode(true);
    setEmailCode('');
    setNotice('أرسلنا رسالة دخول لمرة واحدة. أدخل الرمز إن ظهر في الرسالة، أو اضغط رابط الدخول الموجود فيها؛ لن تتغير كلمة مرورك.');
  };

  const verifyEmailCode = async (event) => {
    event.preventDefault();
    if (!supabase) return setNotice('إعدادات Supabase غير متاحة.');
    const token = emailCode.trim();
    if (!/^\d{6,8}$/.test(token)) return setNotice('أدخل رمز التحقق المكوّن من 6 إلى 8 أرقام.');
    setBusy(true);
    setNotice('');
    const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token, type: 'email' });
    setBusy(false);
    if (error) return setNotice('الرمز غير صحيح أو انتهت صلاحيته. تحقق من أحدث رسالة أو أرسل رمزاً جديداً.');
    setEmailCodeMode(false);
    setEmailCode('');
    setPassword('');
    await refresh();
  };

  const requestPasswordReset = async () => {
    if (!supabase) return setNotice('إعدادات Supabase غير متاحة.');
    if (!email.trim()) return setNotice('أدخل بريد المشرف أولاً.');
    setBusy(true);
    setNotice('');
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: window.location.origin + '/',
    });
    setBusy(false);
    setNotice(error
      ? 'تعذر إرسال رابط الاستعادة. انتظر قليلاً ثم حاول مجدداً، أو تحقق من إعدادات البريد في Supabase.'
      : 'أرسلنا رابط استعادة إلى بريدك. افتح أحدث رسالة مرة واحدة فقط، ثم عيّن كلمة المرور هنا.');
  };

  const saveNewPassword = async (event) => {
    event.preventDefault();
    if (!newPassword || newPassword.length < 8) return setNotice('كلمة المرور الجديدة يجب أن تتكون من 8 أحرف على الأقل.');
    if (newPassword !== confirmPassword) return setNotice('تأكيد كلمة المرور غير مطابق.');
    setBusy(true);
    setNotice('');
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setBusy(false);
    if (error) return setNotice('تعذر حفظ كلمة المرور. افتح أحدث رابط استعادة من بريدك وحاول مجدداً.');
    setPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setResetMode(false);
    setNotice('تم تحديث كلمة المرور. يمكنك الآن دخول المشرف.');
    await refresh();
  };

  const review = async (id, status) => {
    if (!supabase || !admin) return;
    setBusy(true);
    setNotice('');
    const { error } = await supabase.from('listings').update({ status, updated_at: new Date().toISOString() })
      .eq('id', id).eq('status', 'pending');
    setBusy(false);
    if (error) return setNotice('لم يتغير الإعلان. تحقق من صلاحيات المشرف وحاول مجدداً.');
    setItems(current => current.filter(item => item.id !== id));
    setNotice(status === 'published' ? 'تم اعتماد الإعلان ونشره.' : 'تم رفض الإعلان.');
    window.dispatchEvent(new Event('dar:listings-updated'));
  };

  return <>
    <button className="admin-entry" onClick={() => { setOpen(true); setNotice(''); }}>
      <ShieldCheck size={14} /> مراجعة الإعلانات
    </button>
    {open && <div className="modal-backdrop admin-backdrop" onMouseDown={e => e.target === e.currentTarget && setOpen(false)}>
      <section className="admin-panel" dir="rtl" aria-labelledby="admin-heading">
        <div className="admin-panel-head">
          <div><span className="eyebrow muted">إدارة دار</span><h2 id="admin-heading">مراجعة الإعلانات</h2>
            <p>{admin ? 'الإعلانات الجديدة تنتظر قرارك.' : 'هذه الصفحة للمشرفين فقط.'}</p></div>
          <button className="close" onClick={() => setOpen(false)} aria-label="إغلاق"><X /></button>
        </div>
        {admin ? <>
          <div className="admin-toolbar"><span>{items.length} إعلان قيد المراجعة</span><button className="outline" disabled={busy} onClick={refresh}><RefreshCw size={15} /> تحديث</button></div>
          {items.length ? <div className="admin-list">{items.map(item => <article className="admin-card" key={item.id}>
            {item.image && <img src={item.image} alt="صورة العقار" />}
            <div className="admin-card-info"><strong>{item.title}</strong><span>{item.city} · {item.district}</span>
              <span>{new Intl.NumberFormat('ar-SA').format(item.price)} ر.س · {item.type} · {item.purpose}</span>
              <span>{item.area} م² · {item.beds} غرف · {item.baths} حمامات</span>
              <small>{new Date(item.created_at).toLocaleString('ar-SA')}</small>
            </div>
            <div className="admin-card-actions"><button className="primary" disabled={busy} onClick={() => review(item.id, 'published')}><Check size={15} /> اعتماد ونشر</button>
              <button className="admin-reject" disabled={busy} onClick={() => review(item.id, 'rejected')}><X size={15} /> رفض</button></div>
          </article>)}</div> : <p className="empty">لا توجد إعلانات بانتظار المراجعة.</p>}
        </> : resetMode ? <form className="admin-login" onSubmit={saveNewPassword}>
          <label>كلمة المرور الجديدة<input type="password" required minLength={8} autoComplete="new-password" value={newPassword} onChange={e => setNewPassword(e.target.value)} /></label>
          <label>تأكيد كلمة المرور<input type="password" required minLength={8} autoComplete="new-password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} /></label>
          <button className="primary submit" disabled={busy}><KeyRound size={16} /> {busy ? 'جارٍ الحفظ...' : 'حفظ كلمة المرور'}</button>
          <button type="button" className="outline submit" disabled={busy} onClick={() => { setResetMode(false); setNotice(''); }}>العودة إلى دخول المشرف</button>
        </form> : emailCodeMode ? <form className="admin-login" onSubmit={verifyEmailCode}>
          <p>أدخل رمز الدخول المرسل إلى بريدك. إذا وصلتك رسالة برابط، افتح الرابط مرة واحدة بدلاً من إدخال الرمز.</p>
          <label>رمز التحقق<input type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={8} value={emailCode} onChange={e => setEmailCode(e.target.value.replace(/\D/g, '').slice(0, 8))} /></label>
          <button className="primary submit" disabled={busy}><KeyRound size={16} /> {busy ? 'جارٍ التحقق...' : 'تحقق من الرمز ودخول المشرف'}</button>
          <button type="button" className="outline submit" disabled={busy} onClick={requestMagicLink}><Mail size={16} /> إرسال رسالة دخول جديدة</button>
          <button type="button" className="outline submit" disabled={busy} onClick={() => { setEmailCodeMode(false); setEmailCode(''); setNotice(''); }}>العودة إلى دخول كلمة المرور</button>
        </form> : <form className="admin-login" onSubmit={signIn}>
          <label>البريد الإلكتروني<input type="email" required autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} /></label>
          <label>كلمة المرور<input type="password" required autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} /></label>
          <button className="primary submit" disabled={busy}><KeyRound size={16} /> {busy ? 'جارٍ التحقق...' : 'دخول المشرف'}</button>
          <button type="button" className="outline submit" disabled={busy} onClick={requestMagicLink}><Mail size={16} /> إرسال رمز الدخول إلى البريد</button>
          <button type="button" className="outline submit" disabled={busy} onClick={requestPasswordReset}><Mail size={16} /> نسيت كلمة المرور؟ أرسل رابط استعادة</button>
          <small>تحتاج إلى حساب Supabase مفعل وصلاحية مشرف من مسؤول المشروع.</small>
        </form>}
        {notice && <p className="admin-notice" role="status">{notice}</p>}
      </section>
    </div>}
  </>;
}
