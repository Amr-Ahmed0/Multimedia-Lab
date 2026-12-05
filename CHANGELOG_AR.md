# سجل التعديلات - النسخة Python Only

## كل المعالجة بقت بالبايثون
- شلت كل محركات الحساب من الـJavaScript. الموقع بقى بيعرض وبيبعت طلبات للـbackend بس، والبايثون هو اللي بيحسب.
- **Session 01**: الموجة، الـgain، الـsampling، الـquantization، الـDAC وتمارين الطلبة بقوا في `processing/section-01/section01_engine.py`. الصوت اللي بيشتغل بقى ملف WAV بيطلعه البايثون (`/api/section01/wav`)، ولما تغيّر التردد أو الـgain بيطلب نغمة جديدة. الصوت بيشتغل بعد ثانية تقريباً من التغيير.
- **Session 02**: المصفوفة والبكسل، الـgrayscale، الـthreshold، الـresize، الـrotate بقوا في `section02_engine.py`، وشكل Matplotlib بقى صورة Matplotlib حقيقية من السيرفر. التاسكات الأربعة بتتحقق من البايثون.
- **Session 03**: كل الهيستوجرامات (gray, manual, BGR, masked) والتاسكات من `/api/section03/analyze` و`/tasks`. شلت المحرك الاحتياطي اللي كان بيشتغل في المتصفح لو الـbackend واقف.
- **Session 04**: CMY وألواح CMYK وإعادة البناء والمحوّل بتاع البكسل من البايثون (`/api/section04/analyze` و`/pixel`).
- **Image Processing (الاستوديو)**: العمليات والـbrightness/contrast/blur بقت في `/api/studio/process` بدل فلاتر المتصفح.
- Sessions 05-07 كانت بايثون من الأول.
- الصور بتترفع مرة واحدة (`/api/image/upload`) والسيرفر بيحتفظ بيها، وكل slider بيبعت الـid بس.
- لو الـbackend واقف: شريط أحمر في أول الصفحة بيقول "Python backend is offline" مع أمر التشغيل.
- اتصلح bug قديم: Session 02 و Session 03 كان عندهم نفس أسماء دوال التاسكات (`verifyTask1..3`) فأزرار Session 02 كانت بتشغّل تاسكات Session 03. اتغيرت الأسماء.
- ضفت تستات: Session 01 (7)، Session 02 engine (5)، وAPI بقت 12 تست. `run_all_tests.py` بيشغّل كل حاجة بـpytest.
- الـREADME اتحدّث. ملف `sample_data.js` اتمسح (الصورة بتيجي من السيرفر).

---

# سجل التعديلات (Changelog) - التحديث الأخير

## دمج سكاشن موقع Constella (من Week 3 لحد Week 9) بترقيم 1 لـ 7
- Week 3 = Session 01 (Digital Sound)، Week 4 = Session 02، Week 5 = Session 03، Week 6 = Session 04، Week 7 = Session 05، Week 8 = Session 06، Week 9 = Session 07.
- Session 05 (Quantization) و Session 06 (DCT / IDCT) و Session 07 (Wavelet Transform) بقوا شغالين بالكامل: محرك بايثون + تستات + API + صفحة تفاعلية في الموقع.
- سلايدات المحاضرات لكل الـ 7 سيشنز اتنقلت جوه `frontend/decks/`، وفيه زرار "Lecture Slides" في كل سيشن.
- أكواد المحاضرات الأصلية في `processing/section-0N/lecture_code/` (محاضرة 08 اتعدلت عشان تشتغل من غير ملف الصورة).
- شلت Session 08 الفاضي من القايمة (بقت 1-7)، وضفت أيقونة للموقع (كان بيطلع 404).
- التستات: section-05 (5) و section-06 (6) و section-07 (5) و API بقت 7 تستات.
- `PyWavelets` اتضاف في `requirements.txt`.

---

# سجل التعديلات (Changelog)

## إعادة الهيكلة
- `frontend/` : الموقع كله (HTML / CSS / JS) لكل السيشنز.
- `processing/` : كل كود البايثون، وجواه `backend/` (FastAPI) وفولدرات `section-01` لحد `section-04`.
- نقلت `section-03` و `section-04` من الـ root جوه `processing/`، ومسحت فولدر `backend/` القديم (اتنقل لـ `processing/backend/`).
- ضفت `run_all_tests.py` عشان تشغل كل التستات بأمر واحد.

## الأخطاء اللي اتصلحت
1. `section03.js`: متغير `ctx` مش معرّف وكان بيكسر رسم الـ Masked Histogram (ReferenceError).
2. `section03.js`: متغير `pctEl` غلط (الصح `maskPctEl`) فنسبة الماسك مكانتش بتتحدث.
3. `section03.js`: رابط الباك إند بقى يشتغل تلقائي على نفس البورت.
4. `section03_engine.py`: التستات كانت بتفشل (4 من 5) مع OpenCV الجديد؛ دلوقتي بيشتغل مع 4.x و 5.x.
5. `main.py` القديم: كان `uvicorn backend.main:app` بيفشل (import غلط)؛ اتصلح، والسيرفر دلوقتي بيعرض الموقع والـ API مع بعض على `http://localhost:8000`.
6. مسارات الصور في `section-03.py` و `session06_color_models.py` بقت تشتغل من أي فولدر.
7. الـ README كان بيقول إن Session 04 "Roadmap" ومسارات غلط؛ اتصلح بالكامل.

## إضافات
- Section 04 في الباك إند: `/api/section04/convert` و `/api/section04/benchmarks`.
- `section04_engine.py` + `test_section04.py` (6 تستات).
- `processing/backend/test_api.py` (4 تستات للـ API).

## طريقة التشغيل
```
pip install -r processing/backend/requirements.txt
pip install scipy matplotlib pytest
python processing/backend/main.py
```
وافتح http://localhost:8000
اختبار الكل: `python run_all_tests.py`
