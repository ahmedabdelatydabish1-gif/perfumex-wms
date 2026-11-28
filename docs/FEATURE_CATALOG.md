# FEATURE_CATALOG: 80 features of Demo v2 (H.Hunters B2B Perfume WMS)

Status: PROPOSAL (v2.4, 2026-11-28). It becomes the agreed scope when Adel and Ahmed write "Decided" in `docs/PROJECT_STATE.md` section 3. Built from the manager's BRD, our research of comparable systems and the team's AI ideas. It is a work list, not a promise: never show it to the company as a commitment.

## How to read

- **ID**: F01 to F80. Use it in commit messages and when you talk to Claude.
- **Tier**: A = core, B = advanced, C = expansion (mostly Planned: a roadmap slide, not code).
- **Status** (the honest label for the demo): Real = works on seeded data; Simulated = behaves like the real thing but data or devices are simulated, and the UI says so; Planned = roadmap only.
- **Source**: exists = in v1 today (read in the code on 27 Nov, not run); strengthen = exists but needs work; new = not in v1.
- **Focus** (a hint about where the work is, not who owns it; you both work on everything): AI = the core logic lives in `ai-service` (the backend only supplies the generic plumbing, CP-1 and CP-2); APP = no AI needed, it is all backend and frontend; BOTH = needs feature-specific work on both sides, which meet at the listed plug.
- **Plug**: the connection point (CP-n, defined in `docs/AI_HOOKUP.md`) and the frontend slot or page where the AI part appears. "—" = nothing to connect.
- **BRD ref**: where the manager's BRD (FR-xx, section, operation) or the AI ideas table asks for it; "outside the BRD" = our addition.
- Feature names and descriptions are in Arabic (the team's working language); IDs and plugs are the stable keys.

## Counts (computed from the table below)

| | Tier A core | Tier B advanced | Tier C expansion | Total |
|---|---|---|---|---|
| Focus AI | 2 | 4 | 5 | 11 |
| Focus BOTH | 9 | 18 | 1 | 28 |
| Focus APP | 27 | 12 | 2 | 41 |
| **Total** | **38** | **34** | **8** | **80** |

Status: Real 69, Simulated 6, Planned 5. Source: exists 21, strengthen 18, new 41. BRD coverage: FR-01 to FR-20 all covered, and the ten AI ideas of the BRD all covered.
Read the focus counts as load: most of the work is backend and frontend (APP plus the backend side of every BOTH feature); the AI-specific unknowns are vision and OCR. Do those together.

## 1. الالتقاط: بدل الكتابة اليدوية (Capture: scanning instead of typing)

| ID | Feature | What it does | Tier | Status | Source | Focus | Plug | BRD ref |
|---|---|---|---|---|---|---|---|---|
| F01 | قراءة GS1 وSSCC | DataMatrix وSSCC وEAN: الصنف والباتش والصلاحية من مسحة واحدة | A | Real | strengthen | APP | — | FR-04، §4 |
| F02 | الموبايل ككاميرا مسح | مسح بالكاميرا وإدخال يدوي احتياطي، يشتغل كتطبيق ويب | A | Real | exists | APP | — | FR-12 |
| F03 | مستند إلى ASN | فاتورة أو قائمة تعبئة (صورة أو PDF) تتحول لمسودة بثقة لكل حقل | A | Real | new | BOTH | CP-3 · inbound.asn.create | جدول الـ AI |
| F04 | قراءة ملصق الكرتونة | OCR يطلّع الباتش والتاريخ من صورة الملصق | B | Real | new | BOTH | CP-3 · receiving.scan | جدول الـ AI |
| F05 | رسالة العميل إلى أمر بيع | رسالة أو PDF تتحول لمسودة بمطابقة العميل والأصناف والسعر | A | Real | new | BOTH | CP-3 · sales.order.create | خارج الـ BRD |
| F06 | شهادة التحليل للخام | مقارنة الشهادة بالمواصفة وتلوين الفروق | B | Real | new | BOTH | CP-3 · entity.ai-panel (QC) | العملية 4 |
| F07 | أمر صوتي | استلمت 20 كرتونة، بالصوت (تجريبي) | C | Simulated | new | AI | CP-6 · app.assistant (voice button) | خارج الـ BRD |
| F08 | صورة إذن التسليم | استخراج الختم والتاريخ وربطها بالشحنة | C | Planned | new | BOTH | CP-3 · shipping.load | العملية 11 |

## 2. الاستلام والجودة (Receiving and quality)

| ID | Feature | What it does | Tier | Status | Source | Focus | Plug | BRD ref |
|---|---|---|---|---|---|---|---|---|
| F09 | مواعيد الرصيف والـ ASN | حجز رصيف وعمالة وربطه بالإشعار المسبق | A | Real | exists | APP | — | العملية 2 |
| F10 | استلام بالمسح | مطابقة مع الـ ASN، والفروق خارج السماح بموافقة | A | Real | exists | APP | — | FR-03، العملية 3 |
| F11 | تلف الاستلام بالصور | وصف تلقائي للتلف ومسودة مطالبة للمورد | B | Real | new | BOTH | CP-3 + CP-2 · receiving.scan | العملية 3 |
| F12 | حجر وقرار الجودة | حجر تلقائي، والإفراج قرار إنسان باسمه وسببه | A | Real | exists | APP | — | FR-06 |
| F13 | خطط عينات وفحص | قوائم فحص للخام والمنتج النهائي | B | Real | exists | APP | — | العملية 4 |
| F14 | درجة مخاطر المورد | احتمال التأخير والنقص والتلف من تاريخه | B | Real | new | AI | CP-1 + CP-2 · entity.ai-panel (supplier) | فكرة 7 |

## 3. التخزين وتوزيع المستودع (Storage and warehouse layout)

| ID | Feature | What it does | Tier | Status | Source | Focus | Plug | BRD ref |
|---|---|---|---|---|---|---|---|---|
| F15 | مواقع هرمية وملصقاتها | منطقة وممر ورف ومستوى، وباركود لكل موقع | A | Real | exists | APP | — | FR-02 |
| F16 | اقتراح مكان التخزين | منطقة الاشتعال، قفص عالي القيمة، وقرب الشحن للسريع | A | Real | exists | APP | — | FR-07، العملية 5 |
| F17 | حدود المواد الخطرة | تحذير قبل تجاوز حد الكمية لكل منطقة | A | Real | strengthen | APP | — | العملية 14 |
| F18 | خريطة المستودع الحية | امتلاء وحرارة ومهام على الخريطة | A | Real | exists | APP | — | العملية 14 |
| F19 | Heat map للحركة | أماكن الازدحام وزمن المشي | B | Real | new | BOTH | CP-1 · warehouse.map | فكرة 6 |
| F20 | Slotting ذكي | سرعة الصنف وارتباطه بغيره والقيود، واقتراح نقل | B | Real | new | BOTH | CP-5 (Slotting) · warehouse.map | فكرة 6 |
| F21 | لو غيّرنا الترتيب؟ | قبل وبعد: المشي المتوقع على بيانات العرض | B | Real | new | BOTH | CP-5 (WhatIf) · warehouse.map | فكرة 6 |
| F22 | تجديد منطقة الالتقاط | حد أدنى بيتغير مع الطلب الفعلي | B | Real | strengthen | BOTH | CP-1 + CP-2 (replenish.move) | FR-11، العملية 7 |
| F23 | شبكة المستودعات | اقتراح نقل المخزون بين مستودع المصنع ومستودعات التوزيع | B | Real | new | BOTH | CP-5 (Transfer) + CP-2 | خارج الـ BRD |
| F24 | حرارة ورطوبة | قراءات حساسات (محاكاة) وتنبيه عند التجاوز | B | Simulated | strengthen | APP | — | العملية 14 |

## 4. المخزون والتتبع (Inventory and traceability)

| ID | Feature | What it does | Tier | Status | Source | Focus | Plug | BRD ref |
|---|---|---|---|---|---|---|---|---|
| F25 | ملف الصنف | مستويات التعبئة والأبعاد والوزن وخصائص التخزين | A | Real | exists | APP | — | FR-01، العملية 1 |
| F26 | تتبع الباتش | باتش وتاريخ إنتاج وانتهاء على كل حركة | A | Real | exists | APP | — | FR-04 |
| F27 | حالات المخزون | متاح وحجر ومحجوز وتالف وتستر ومرتجع | A | Real | exists | APP | — | FR-05، العملية 6 |
| F28 | شجرة نسب الدفعة | خام ← دفعة ← عملاء، في صفحة واحدة | A | Real | strengthen | APP | — | §4.2 |
| F29 | استدعاء Recall | تتبع وحجز وإشعار وتقرير في دقائق | A | Real | exists | APP | — | §4.2 |
| F30 | الجرد الذكي | دوري وأعمى وبالاستثناء، وتسوية بموافقة | A | Real | exists | APP | — | FR-17، العملية 13 |
| F31 | كاشف الخسائر الصامتة | خام مقابل إنتاج، فروق جرد متكررة، تسويات شاذة | B | Real | new | AI | CP-1 + CP-2 (count.request) | جدول الـ AI |
| F32 | توقع الراكد والعروض | صنف هيبقى راكد ← عميل وعرض مناسب | B | Real | new | AI | CP-1 + CP-2 (offer.draft) | فكرة 3 |
| F33 | الصلاحية بالحرارة | عمر الدفعة حسب الحرارة اللي مرّت بيها (توضيحي) | C | Simulated | new | AI | CP-1 + CP-2 · entity.ai-panel (batch) | فكرة 4 |
| F34 | تحقق الأصالة | رقم تسلسلي ومرتجع مشكوك فيه، والقرار إنسان | B | Real | exists | APP | — | فكرة 9 |
| F35 | أطقم الهدايا والتستر | تجميع وفصل المخزون غير القابل للبيع | B | Real | exists | APP | — | FR-13، العملية 10 |

## 5. الصرف والتعبئة والكراتين (Outbound, packing and cartons)

| ID | Feature | What it does | Tier | Status | Source | Focus | Plug | BRD ref |
|---|---|---|---|---|---|---|---|---|
| F36 | أمر بيع بسعر وVAT | بالدرهم، والـ VAT من الإعدادات | A | Real | new | APP | — | خارج الـ BRD |
| F37 | فحص الائتمان | قبل أمر التجهيز، والتجاوز بموافقة | A | Real | new | APP | CP-2 (rule card; the AI may draft the message) | FR-10، العملية 8 |
| F38 | FEFO وحد الصلاحية | لكل عميل أقل صلاحية يقبلها | A | Real | exists | APP | — | FR-08 |
| F39 | باتش موحد للأمر | أطول صلاحية وأقل بقايا مبعثرة | A | Real | strengthen | APP | — | FR-09، فكرة 2 |
| F40 | موجات ومسار التقاط | كرتونة أو بالتة أو وحدة، بأقصر مسار | B | Real | strengthen | BOTH | CP-5 (Pick, optional) | FR-12، العملية 9 |
| F41 | اختيار الكرتونة | حسب الأبعاد والوزن وهشاشة الزجاج وحشو الحماية | B | Real | new | BOTH | CP-5 (Cartons) · outbound.pack | خارج الـ BRD |
| F42 | بناء البالتة 3D | ثقيل تحت، هش فوق، والقابل للاشتعال منفصل | B | Real | new | BOTH | CP-5 (Pallets) · outbound.pack | خارج الـ BRD |
| F43 | محطة التعبئة بالتحقق | مسح وصورة يمنعوا الحجم أو النسخة الغلط | B | Real | new | BOTH | CP-4 (PackVerification) · outbound.pack | فكرة 1 |
| F44 | ملصقات SSCC والشحن | ملصق بالتة وشحن وتحذير | A | Real | strengthen | APP | — | FR-14 |

## 6. الشحن والنقل (Shipping and transport)

| ID | Feature | What it does | Tier | Status | Source | Focus | Plug | BRD ref |
|---|---|---|---|---|---|---|---|---|
| F45 | تخطيط الشحنة | ناقل ومركبة وسائق وختم | B | Real | strengthen | APP | — | العملية 11 |
| F46 | خطة التحميل | ترتيب حسب خط السير والوزن وحد المواد الخطرة | B | Real | new | BOTH | CP-5 (Load) · shipping.load | العملية 11 |
| F47 | مسح التحميل | مفيش شاحنة تتحرك قبل التطابق الكامل | A | Real | exists | APP | — | العملية 11 |
| F48 | مستندات الشحن | خطر UN1266 وتصدير، مسودة بمراجعة بشرية | B | Real | strengthen | APP | — | FR-15، فكرة 8 |
| F49 | جدولة الأرصفة | فتحات استلام وتحميل وحل تعارض الأبواب | B | Real | strengthen | APP | — | العملية 2 |
| F50 | تتبع الشحنة وETA | خريطة وتأخير متوقع وإشعار العميل (محاكاة) | C | Simulated | new | APP | — | خارج الـ BRD |
| F51 | إثبات التسليم | توقيع أو صورة مربوطة بالأمر | B | Real | strengthen | APP | — | العملية 11 |
| F52 | المرتجعات | سبب ورقم باتش وقرار وتحليل أسباب | B | Real | exists | APP | — | FR-16، العملية 12 |
| F53 | تحويل بين المستودعات | شحنة واستلام ورصيد في الطريق | B | Real | exists | APP | — | خارج الـ BRD |

## 7. العيون: كاميرات وحساسات (Eyes: cameras and sensors)

| ID | Feature | What it does | Tier | Status | Source | Focus | Plug | BRD ref |
|---|---|---|---|---|---|---|---|---|
| F54 | دليل مرتبط بالحركة | لقطة أو مقطع لحظة مسح البالتة، مربوط بالأمر | A | Real | new | BOTH | CP-4 · entity.ai-panel (movement) | FR-19 |
| F55 | عدّ الرصيف | عدّ البالتات والكراتين قصاد أمر الشحن | B | Real | new | BOTH | CP-4 + CP-2 · shipping.load | العملية 11 |
| F56 | خروج غير مسجل | ربط حدث الفيديو بحركات النظام وتنبيه | B | Real | new | BOTH | CP-4 + CP-2 | فكرة 5 |
| F57 | دخول قفص أو منطقة محظورة | حضور بدون مهمة أو تصريح ثم تنبيه | B | Real | new | BOTH | CP-4 + CP-2 | العملية 14 |
| F58 | سلامة الرصيف | رافعة ومشاة، وممر أو مخرج مسدود | C | Planned | new | AI | CP-4 | العملية 14 |
| F59 | بوابة ANPR | تسجيل دخول الشاحنة بلوحتها | C | Planned | new | AI | CP-4 | خارج الـ BRD |
| F60 | جدار الكاميرات | مقاطع مسجلة تتعرض كبث، ومكتوب عليها كده | A | Simulated | new | AI | CP-4 · /ai/vision | خارج الـ BRD |
| F61 | الخصوصية | تشويش الوجوه، وحفظ الأحداث بدل الفيديو، وصلاحيات | A | Real | new | BOTH | CP-4 | §7.4 |

## 8. المخ: مركز القيادة والـ agent (Brain: control tower and agent)

| ID | Feature | What it does | Tier | Status | Source | Focus | Plug | BRD ref |
|---|---|---|---|---|---|---|---|---|
| F62 | تقرير الصبح | ملخص يومي وتسليم وردية، تلقائي | A | Real | new | AI | CP-1 + CP-2 (Brief) · /ai/control-tower | خارج الـ BRD |
| F63 | كروت الـ agent | إشارة ← سبب ← إجراء ← موافقة | A | Real | new | BOTH | CP-2 · /ai/control-tower | خارج الـ BRD |
| F64 | صلاحيات الـ AI | إدارة المصنع تحدد مستوى كل إجراء | A | Real | new | BOTH | CP-2 (policy) · /ai/policy | خارج الـ BRD |
| F65 | اسأل بالعربي | أسئلة على بيانات النظام بأدوات ثابتة | A | Real | strengthen | BOTH | CP-6 + CP-1 · app.assistant | فكرة 10 |
| F66 | لو حصل كذا؟ | جرّب القرار قبل الموافقة | B | Real | new | BOTH | CP-5 (WhatIf) | خارج الـ BRD |
| F67 | مدير الإشعارات | موردين وعملاء ومديرين، بريد حقيقي وواتساب محاكاة | B | Real | new | BOTH | CP-2 (draftMessage) + notifications module | خارج الـ BRD |
| F68 | تقارير مجدولة | تتبعت للمخوّلين بس | B | Real | new | APP | — | العملية 15 |
| F69 | مؤشرات الـ BRD | العشرة بتعريف موحد ومصدر واحد | A | Real | strengthen | APP | — | §6، FR-20، العملية 15 |
| F70 | توقع الطلب والعمالة | خط أساس بسيط لتخطيط الورديات | B | Real | new | AI | CP-1 | جدول الـ AI |
| F71 | سجل المراجعة | حضّره مين وأكده مين | A | Real | strengthen | APP | CP-2 (audit fields preparedBy / confirmedBy) | FR-19 |

## 9. الأساس والربط (Foundation and integration)

| ID | Feature | What it does | Tier | Status | Source | Focus | Plug | BRD ref |
|---|---|---|---|---|---|---|---|---|
| F72 | ربط الـ ERP | adapter: طلبات بيع وشراء، مخزون، تأكيد شحن | A | Simulated | strengthen | APP | — | FR-18 |
| F73 | صلاحيات ودخول | حسب الدور والمستودع، مع MFA | A | Real | exists | APP | — | FR-19 |
| F74 | عربي وإنجليزي | RTL، بالدرهم، وVAT بالإعدادات | A | Real | strengthen | APP | — | خارج الـ BRD |
| F75 | وضع العرض الموجّه | سيناريو مبرمج وزر Reset وعلامة حقيقي أو محاكاة | A | Real | new | BOTH | demo seed | خارج الـ BRD |
| F76 | بيانات واقعية للإمارات | عملاء وموردين وأصناف وباتشات قريبة الانتهاء | A | Real | new | BOTH | demo seed | خارج الـ BRD |
| F77 | سلامة وامتثال | سجلات فحص وتدريب وصيانة ومحاضر الدفاع المدني | A | Real | exists | APP | — | العملية 14 |
| F78 | ربط VMS وCCTV | RTSP وONVIF لكاميرات حقيقية | C | Planned | new | AI | CP-4 (RTSP / ONVIF ingest) | خارج الـ BRD |
| F79 | مرجع الفاتورة الإلكترونية | الـ ERP يصدرها والنظام يخزن المرجع | C | Planned | new | APP | — | خارج الـ BRD |
| F80 | API وWebhooks | للربط بأي نظام | B | Real | strengthen | APP | — | FR-18 |
