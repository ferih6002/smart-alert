مشروع: smart-alert
محتوى الحزمة:
- server.js         (خادم Node.js بسيط)
- package.json
- init_db.sql       (قالب إنشاء الجدول)
- public/           (واجهات المستخدم واللوحة)
  - index.html
  - admin.html
  - app.js
  - admin.js
  - styles.css
- uploads/          (حيث تحفظ الوسائط المرفوعة)

تعليمات التشغيل محلياً:
1. افتح الطرفية داخل المجلد smart-alert
2. نفّذ:
   npm install
   node server.js
3. افتح المتصفح:
   http://localhost:3000/index.html  (واجهة المستخدم)
   http://localhost:3000/admin.html  (لوحة الإدارة)

ملاحظات:
- هذا نموذج تعليمي قابل للتطوير.
- لتشغيل WebSocket/HTTPS في بيئة إنتاج، اضبط nginx أو استخدم منصة استضافة.
