# APEX Racing | سباقات أبيكس

لعبة متصفح فردية عربية، تحتاج إلى WebGL 2 ومتصفح حديث. لا توجد خدمة تسجيل دخول أو خادم لحفظ البيانات.

## التشغيل والنشر

- ثبّت الحزم باستخدام `npm ci` ثم شغّل `npm run dev` للتطوير.
- استخدم `npm run build` ثم `npm run preview` لاختبار إصدار الإنتاج.
- انشر مجلد `dist` بالكامل في جذر نطاق HTTPS. لا تفتح ملف HTML منفردًا عبر `file:`، فاللعبة تحمّل ملفات GLB وDraco والصوت والصور من نفس الموقع.
- من الإعدادات اختر «نافذة مستقلة» لفتح عنوان الصفحة الحالية في تبويب جديد، أو اضغط F لملء الشاشة إذا سمحت المنصة. قد تحتاج إلى السماح للحساسات في إعدادات المتصفح.

## اللعب

اختر السيارة بالسهمين أو من الجراج، ثم اختر سباقًا ومضمارًا. التسارع تلقائي؛ W يزيد التسارع وS للفرملة وA/D للتوجيه. استخدم Shift للدريفت وSpace للنيترو، واضغط مرتين بسرعة للدوران أو زيادة قوة النيترو. الدرع E، إعادة التموضع R، الكاميرا C، النظر للخلف B، التصوير P، الإيقاف Esc. اسحب في نمط التصوير لتدوير الكاميرا. اختر الجودة الاقتصادية على الأجهزة الضعيفة.

## الأصول والنطاق

الكتالوج في `src/assets_glbs.json`. المصادر وبيانات الإسناد المتوفرة في `public/credits.json` و`public/audio/credits.txt`. بعض ملفات المصدر لا تذكر ترخيصًا صريحًا؛ يجب التأكد من حقوق الاستخدام والعلامات التجارية قبل التوزيع التجاري. هذه ليست لعبة مرخصة من الشركات المصنّعة. صور الغلاف والقوائم الفنية لا تمثل إخراج المحرك لحظيًا. العينات الصوتية مشتركة بين السيارات وتتغير وفق السرعة والدورات. الفيزياء أركيد، والمقصورة طبقة بصرية مشتركة. الحفظ والتوقيت والشبح محلية في المتصفح فقط.


## Latest development batch

- Pass 10: collision damage and body appearance response.
- Pass 11: damage-based handling penalties and smoke feedback.
- Pass 12: collectible trackside repair pickup.

The three passes are included together in this archive. Source syntax was checked with the TypeScript transpiler; a full Vite build and in-browser race test could not be run because project dependencies were unavailable in the environment.

## Latest development pass
See `PASS_13_15.md` for the smart-rival lane selection, coordinated police response, and live race challenge HUD added in this pass, including verification limitations.

## Development passes 16–18
- Pass 16: adaptive rival pace bounded to keep difficulty competitive without abrupt rubber-banding.
- Pass 17: predictive police interception and pressure-based flanking formation.
- Pass 18: championship completion reward for finishing all four Grand Prix rounds.
- See `PASS_16_18.md` for details and verification status.


## PASS 19 — Save Recovery

Added safe save migration/validation and guarded autosave writes. See `PASS_19_SAVE_RECOVERY.md`.
