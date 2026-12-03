# Undo Safety Report

- **Production Fix (`index.html:4099`):** `karbaarAnswer()` previously gated `agentParse(userText)` behind `looksLikeAction(userText)` (which requires a digit `!/\d/.test(n)`). Added `!QUESTION_RX.test(userText)` + Undo intent guard so non-digit Undo commands (`'ভুল হয়েছে, শেষ এন্ট্রি বাতিল করো'`) reach `agentParse()` while questions (`'গতকালের ভুল হিসাব কিভাবে ঠিক করব?'`) do **not** trigger `undoLastAction()`.
- **Browser Verification:**
  - `T1-F09-05`: Persistent LIFO Undo reverts last transaction across reload (**PASS**).
  - `T1-F13-04`: Voice/Chat Undo command (`'ভুল হয়েছে, শেষ এন্ট্রি বাতিল করো'`) reverts confirmed AI credit sale (`p3` stock `10 -> 8 -> 10`, sales & `রহিম` baki reverted) (**PASS**).
