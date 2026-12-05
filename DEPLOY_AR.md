# رفع Multimedia Lab أونلاين مجانًا (GitHub + Render)

آخر تحقق من الحدود: 5 ديسمبر 2026. الشروط بتتغير، راجع الروابط قبل ما تبدأ.

## الأول: دور GitHub
- GitHub بيحفظ الكود (repo) ومنه Render بيسحب المشروع ويشغّله.
- GitHub Pages بيستضيف ملفات ثابتة بس (HTML/CSS/JS) ومينفعش يشغّل بايثون. موقعك كل حسابه في الـbackend، فلو رفعته على Pages هتظهر رسالة "Python backend is offline". عشان كده الـbackend محتاج مكان تاني.

## الخطوة 1: ارفع المشروع على GitHub
1. اعمل حساب على github.com واعمل Repository جديد (مثلًا Multimedia-Lab) من غير README.
2. فك الملف (غيّر الاسم من .zip.txt إلى .zip) وافتح Terminal جوه الفولدر، ونفّذ الأوامر اللي GitHub بيعرضها لك بعد إنشاء الـrepo (قسم "push an existing repository"). هتبقى زي كده:
```
git init
git add .
git commit -m "Multimedia Lab Python-only"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/Multimedia-Lab.git
git push -u origin main
```
3. ملف .gitignore موجود وبيمنع رفع uploads وoutputs.
4. لو هتستخدم الـrepo القديم بنفس الاسم، خد بالك إن الـpush هيغيّر الكود اللي فيه.

## الخطوة 2: شغّل الـbackend على Render (مجاني، من غير كارت)
1. ادخل render.com واعمل حساب بـ "Sign in with GitHub".
2. اضغط New > Blueprint، واختار الـrepo. Render هيقرا ملف render.yaml لوحده (فيه كل الإعدادات). اضغط Apply.
   لو عملت Web Service يدوي: Runtime = Python 3، Build Command = `pip install -r requirements.txt`، Start Command = `uvicorn main:app --app-dir processing/backend --host 0.0.0.0 --port $PORT`، Instance Type = Free، وضيف Environment Variables: `PYTHON_VERSION=3.11.9` و`MAX_STORED=4` و`MAX_PIXELS=1000000`.
3. استنى البيلد (كام دقيقة). هيديك رابط زي https://multimedia-lab.onrender.com وفتحه يشغّل الموقع كله.
4. اختبر: افتح الرابط + /api/health لازم يرجّع {"status":"online"...}.

كل push جديد على GitHub بيعمل نشر تلقائي.

## الخطوة 3: مشكلة النوم والحل
- Render المجاني بينام بعد 15 دقيقة من غير أي زيارة، وأول زيارة بعدها بتاخد حوالي دقيقة عشان يصحى.
- الحل المجاني: خدمة مراقبة خارجية تزور الموقع كل 5 دقايق فيفضل صاحي. UptimeRobot خطتها المجانية 50 monitor وفاصل 5 دقايق، من غير كارت، ومسموحة لأي استخدام:
  1. اعمل حساب على uptimerobot.com.
  2. Add New Monitor > نوع HTTP(s) > الرابط https://YOUR-APP.onrender.com/api/health > Interval = 5 minutes.
- الحسبة: Render بيدّي 750 ساعة مجانية في الشهر لكل حساب، والشهر الطويل 744 ساعة، فخدمة واحدة تفضل صاحية طول الشهر. لو عملت خدمة مجانية تانية على نفس الحساب، الاتنين هيقفوا قبل آخر الشهر.
- كلام صريح: توثيق Render ما بيقولش صراحة إن الـping مسموح أو ممنوع، ومكتوب إن الخدمة المجانية ممكن تتعمل لها restart في أي وقت وإنها مش للـproduction. الحل شغال عمليًا لكن مش مضمون 100%.
- لو مش عايز pinger: الموقع هيشتغل برضه، بس أول زيارة بعد فترة هتستنى دقيقة.

## حدود لازم تعرفها (Render المجاني)
- 512 MB رام و0.1 CPU، فالمعالجة أبطأ من جهازك. عشان كده حطينا حد للصور المرفوعة حوالي 1 ميجابكسل (مثلًا 1280×780). صورة أكبر هتظهر لها رسالة "Image is too large". جربنا محليًا: صورة 1000×750 استهلكت حوالي 240 MB، وصورة 1600×1200 وصلت حوالي 445 MB وده قريب من الحد. تقدر ترفع الحد من MAX_PIXELS على مسؤوليتك.
- الصور المرفوعة بتتمسح مع أي restart أو نوم (مفيش تخزين دائم). الموقع مش محتاج تخزين دائم.
- لو خلصت الساعات أو الـbandwidth الشهري، Render بيوقف الخدمة لحد أول الشهر الجاي.

## بدائل (مش الأنسب لحالتك)
- Hugging Face Spaces: الـCPU Basic (16GB رام) بلا تكلفة، لكن إنشاء Docker Space جديد حاليًا بيتطلب خطة مدفوعة (PRO). يعني مش مجاني.
- Koyeb: بيطلب كارت بنكي (وبيعمل hold تحقق). Fly.io: دولار واحد من غير كارت لمدة 7 أيام، بعدها لازم كارت.
- Oracle Cloud Always Free: جهاز VM شغال 24/7 من غير نوم (1GB رام AMD، أو Arm لحد 2 OCPU و12GB)، لكن لازم كارت بنكي للتحقق (من غير خصم) ومش بيقبل الكروت الافتراضية أو prepaid، وممكن يسحب الجهاز لو فضل خامل 7 أيام. فيه Dockerfile جاهز في المشروع لو اخترت ده.
- PythonAnywhere المجاني: 100 ثانية CPU بس، وتطبيق واحد بينتهي كل شهر، ودعم FastAPI تجريبي. مش مناسب.

## تشغيل محلي (زي ما كان)
```
pip install -r requirements-dev.txt
python processing/backend/main.py
```
ثم افتح http://localhost:8000

## المصادر
- https://render.com/docs/free
- https://uptimerobot.com/pricing/
- https://huggingface.co/docs/hub/spaces-overview
- https://www.koyeb.com/docs/faqs/pricing
- https://docs.fly.io/about/free-plan
- https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm
- https://www.oracle.com/cloud/free/faq/
- https://help.pythonanywhere.com/pages/FreeAccountsFeatures/
