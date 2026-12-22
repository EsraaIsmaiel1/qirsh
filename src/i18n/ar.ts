/**
 * Arabic for every English line passed to t(). Keys are the exact English text.
 * Modern Standard Arabic; amounts and dates keep Western digits, like the amount fields.
 */
export const AR: Record<string, string> = {
  // Language and general
  'Restart needed': 'إعادة التشغيل مطلوبة',
  'Close and reopen Qirsh to finish switching the layout.':
    'أغلق تطبيق قرش وافتحه من جديد لإكمال تغيير اتجاه الواجهة.',
  Language: 'اللغة',
  Loading: 'جارٍ التحميل',
  "Couldn't load this": 'تعذّر التحميل',
  'Try again': 'حاول مرة أخرى',
  'Please try again.': 'يرجى المحاولة مرة أخرى.',
  'Something went wrong': 'حدث خطأ ما',
  'Something went wrong. Please try again.': 'حدث خطأ ما. يرجى المحاولة مرة أخرى.',
  'Network error. Check your connection and try again.':
    'خطأ في الشبكة. تحقق من اتصالك وحاول مرة أخرى.',
  'Go back': 'رجوع',
  Back: 'رجوع',
  Cancel: 'إلغاء',
  OK: 'حسنًا',
  Continue: 'متابعة',
  Delete: 'حذف',
  Save: 'حفظ',
  'Saving...': 'جارٍ الحفظ...',
  'Deleting...': 'جارٍ الحذف...',
  'Processing...': 'جارٍ التنفيذ...',
  Remove: 'إزالة',
  'Removing...': 'جارٍ الإزالة...',
  Find: 'بحث',
  Share: 'مشاركة',
  Download: 'تنزيل',
  Skip: 'تخطٍّ',
  Next: 'التالي',
  'Get Started': 'ابدأ الآن',
  'Not now': 'ليس الآن',
  'Not available': 'غير متاح',
  Off: 'متوقف',
  Welcome: 'أهلًا بك',

  // Navigation
  Home: 'الرئيسية',
  Transactions: 'المعاملات',
  Analytics: 'التحليلات',
  Settings: 'الإعدادات',

  // Balance and home
  'Total Balance': 'إجمالي الرصيد',
  'Hide balance': 'إخفاء الرصيد',
  'Show balance': 'إظهار الرصيد',
  'Wallet ID:': 'معرّف المحفظة:',
  'Wallet ID': 'معرّف المحفظة',
  'Good Morning': 'صباح الخير',
  'Good Afternoon': 'مساء الخير',
  'Good Evening': 'مساء الخير',
  'Notifications, new activity': 'الإشعارات، نشاط جديد',
  Notifications: 'الإشعارات',
  Send: 'إرسال',
  Receive: 'استلام',
  'Add Money': 'إضافة أموال',
  Expense: 'مصروف',
  Income: 'دخل',
  Transfer: 'تحويل',
  'Recent Transactions': 'أحدث المعاملات',
  'See All': 'عرض الكل',
  'No transactions yet': 'لا توجد معاملات بعد',
  'Money you send, receive or spend will show up here.':
    'ستظهر هنا الأموال التي ترسلها أو تستلمها أو تنفقها.',

  // Transaction status and rows
  Completed: 'مكتملة',
  Pending: 'قيد التنفيذ',
  Failed: 'فشلت',

  // Built-in categories
  Bills: 'الفواتير',
  Dining: 'المطاعم',
  Education: 'التعليم',
  Entertainment: 'الترفيه',
  Groceries: 'البقالة',
  Health: 'الصحة',
  Shopping: 'التسوق',
  Transportation: 'المواصلات',
  Freelance: 'العمل الحر',
  Other: 'أخرى',
  Salary: 'الراتب',

  // PIN
  'Use fingerprint or Face ID': 'استخدم البصمة أو بصمة الوجه',
  'Too many wrong attempts. Your PIN is locked until {time}.':
    'محاولات خاطئة كثيرة. رقمك السري مقفل حتى {time}.',
  'Too many wrong attempts. Try again after {time}.':
    'محاولات خاطئة كثيرة. حاول مرة أخرى بعد {time}.',
  'Wrong PIN. 1 attempt left.': 'رقم سري خاطئ. تبقّت محاولة واحدة.',
  'Wrong PIN. {count} attempts left.': 'رقم سري خاطئ. المحاولات المتبقية: {count}.',
  'Current PIN is wrong. 1 attempt left.': 'الرقم السري الحالي خاطئ. تبقّت محاولة واحدة.',
  'Current PIN is wrong. {count} attempts left.':
    'الرقم السري الحالي خاطئ. المحاولات المتبقية: {count}.',
  'PIN locked': 'الرقم السري مقفل',
  'Set up your PIN': 'أنشئ رقمك السري',
  'Please create a payment PIN first.': 'يرجى إنشاء رقم سري للدفع أولًا.',
  'Your PIN changed. Enter it to continue; biometric unlock was turned off.':
    'تم تغيير رقمك السري. أدخله للمتابعة؛ وتم إيقاف الدخول بالبصمة.',
  'Enter your PIN': 'أدخل رقمك السري',
  'Confirm this payment with your 6-digit PIN': 'أكّد هذا الدفع برقمك السري المكوّن من 6 أرقام',
  'Set up your payment PIN': 'أنشئ رقمك السري للدفع',
  'For your security, payments need a 6-digit PIN. It only takes a moment.':
    'لحمايتك، تحتاج المدفوعات إلى رقم سري من 6 أرقام. لن يستغرق ذلك سوى لحظة.',
  'Set PIN': 'إنشاء رقم سري',
  'Set Payment PIN': 'إنشاء رقم سري للدفع',
  'Change PIN': 'تغيير الرقم السري',
  'PIN changed': 'تم تغيير الرقم السري',
  'PIN reset': 'تمت إعادة تعيين الرقم السري',
  'The smallest top-up is EGP 10.00.': 'أقل مبلغ للشحن هو EGP 10.00.',
  'The largest top-up is EGP 20,000.00.': 'أكبر مبلغ للشحن هو EGP 20,000.00.',
  'Adding money is not available yet.': 'إضافة الأموال غير متاحة بعد.',
  "We couldn't reach the payment provider. Please try again.":
    'تعذّر الاتصال بمزوّد الدفع. يرجى المحاولة مرة أخرى.',
  'Payment sent to Paymob': 'تم تحويلك إلى Paymob',
  'If the payment went through, {amount} will show in your balance in a moment.':
    'إذا تمّت عملية الدفع، سيظهر مبلغ {amount} في رصيدك خلال لحظات.',
  "Couldn't start the payment": 'تعذّر بدء عملية الدفع',
  'Amount to add': 'المبلغ المراد إضافته',
  'Pay by card or mobile wallet on Paymob’s secure page.':
    'ادفع بالبطاقة أو المحفظة الإلكترونية عبر صفحة Paymob الآمنة.',
  'Continue to payment': 'المتابعة إلى الدفع',
  'Forgot PIN?': 'نسيت الرقم السري؟',
  'Forgot your PIN?': 'نسيت رقمك السري؟',
  'Enter your account password to set a new PIN.':
    'أدخل كلمة مرور حسابك لتعيين رقم سري جديد.',
  'Incorrect password.': 'كلمة المرور غير صحيحة.',
  'Please enter your password again to reset your PIN.':
    'يرجى إدخال كلمة المرور مرة أخرى لإعادة تعيين الرقم السري.',
  'Hide password': 'إخفاء كلمة المرور',
  'Show password': 'إظهار كلمة المرور',
  'PIN created': 'تم إنشاء الرقم السري',
  'Use your new PIN for your next payment.': 'استخدم رقمك السري الجديد في دفعتك القادمة.',
  'You will be asked for this PIN before every payment.':
    'سيُطلب منك هذا الرقم السري قبل كل عملية دفع.',
  'Your new PIN must be different from the current one.':
    'يجب أن يكون الرقم السري الجديد مختلفًا عن الحالي.',
  "PINs didn't match. Please choose your new PIN again.":
    'الرقمان غير متطابقين. يرجى اختيار رقمك السري الجديد مرة أخرى.',
  'Enter current PIN': 'أدخل الرقم السري الحالي',
  'Choose a new PIN': 'اختر رقمًا سريًا جديدًا',
  'Create your payment PIN': 'أنشئ رقمك السري للدفع',
  'Confirm your PIN': 'أكّد رقمك السري',
  'To change your PIN, first confirm the one you use now.':
    'لتغيير رقمك السري، أكّد أولًا الرقم الذي تستخدمه حاليًا.',
  '6 digits. Avoid easy ones like 123456 or your birth year.':
    '6 أرقام. تجنّب الأرقام السهلة مثل 123456 أو سنة ميلادك.',
  'Enter the same 6 digits again.': 'أدخل الأرقام الستة نفسها مرة أخرى.',
  'PIN must be 6 digits.': 'يجب أن يتكون الرقم السري من 6 أرقام.',
  "Don't use the same digit six times.": 'لا تستخدم الرقم نفسه ست مرات.',
  "Don't use a simple sequence like 123456.": 'لا تستخدم تسلسلًا بسيطًا مثل 123456.',
  'That PIN is too easy to guess. Choose another one.':
    'هذا الرقم السري سهل التخمين. اختر رقمًا آخر.',
  'Use PIN': 'استخدم الرقم السري',
  'Confirm to enable biometric payments': 'أكّد لتفعيل الدفع بالبصمة',
  'Confirm payment': 'تأكيد الدفع',
  'Confirm with PIN': 'التأكيد بالرقم السري',

  // Send money
  'Send Money': 'إرسال أموال',
  'Send {amount} to {name}': 'إرسال {amount} إلى {name}',
  'Money sent': 'تم إرسال الأموال',
  '{amount} sent to {name}.': 'تم إرسال {amount} إلى {name}.',
  'Search failed': 'فشل البحث',
  'Transfer failed': 'فشل التحويل',
  'Amount to Send': 'المبلغ المراد إرساله',
  'Not enough balance (available {amount})': 'الرصيد غير كافٍ (المتاح {amount})',
  'Available: {amount}': 'المتاح: {amount}',
  'Send To': 'إرسال إلى',
  'Find by wallet ID or email': 'ابحث بمعرّف المحفظة أو البريد الإلكتروني',
  '@wallet_id or email': '@معرّف_المحفظة أو البريد الإلكتروني',
  'No Qirsh user found. Check the wallet ID or email and try again.':
    'لم يتم العثور على مستخدم في قرش. تحقق من معرّف المحفظة أو البريد الإلكتروني وحاول مرة أخرى.',
  Recent: 'الأحدث',
  'No contacts yet': 'لا توجد جهات اتصال بعد',
  'People you send money to will appear here.': 'سيظهر هنا الأشخاص الذين ترسل إليهم الأموال.',
  'Confirm Transfer': 'تأكيد التحويل',
  To: 'إلى',
  From: 'من',
  'Transfer Fee': 'رسوم التحويل',
  Free: 'مجانًا',
  'Total Amount': 'المبلغ الإجمالي',
  'Balance After': 'الرصيد بعد العملية',
  'Add Note (Optional)': 'إضافة ملاحظة (اختياري)',
  "What's this for?": 'ما الغرض من هذا المبلغ؟',
  'Confirm & Send': 'تأكيد وإرسال',

  // Expenses
  'Add Expense': 'إضافة مصروف',
  'Expense Amount': 'مبلغ المصروف',
  'Pay {amount} for {category} from your wallet': 'دفع {amount} لـ{category} من محفظتك',
  "Couldn't save expense": 'تعذّر حفظ المصروف',
  'Select Category': 'اختر الفئة',
  'No categories': 'لا توجد فئات',
  'Categories could not be found.': 'تعذّر العثور على الفئات.',
  'New category': 'فئة جديدة',
  'Confirm Expense': 'تأكيد المصروف',
  Category: 'الفئة',
  'Budget Left After This': 'المتبقي من الميزانية بعد ذلك',
  'No budget set': 'لم تُحدَّد ميزانية',
  'Paid from wallet': 'الدفع من المحفظة',
  'Deducted from your balance': 'يُخصم من رصيدك',
  'Paid another way (cash/card), only tracked': 'دُفع بطريقة أخرى (نقدًا/بطاقة)، للتتبّع فقط',
  'What did you spend on?': 'على ماذا أنفقت؟',

  // Budgets and categories
  'Budgets & categories': 'الميزانيات والفئات',
  'of {amount}': 'من {amount}',
  'Over budget by {amount}': 'تجاوزت الميزانية بمقدار {amount}',
  '{amount} left across 1 category': 'المتبقي {amount} في فئة واحدة',
  '{amount} left across {count} categories': 'المتبقي {amount} في {count} فئات',
  "No budgets yet. Tap a category below to set a monthly limit. You'll see what is left before you confirm each expense.":
    'لا توجد ميزانيات بعد. اضغط على فئة بالأسفل لتحديد حد شهري، وسترى المتبقي قبل تأكيد كل مصروف.',
  '{spent} of {budget}': '{spent} من {budget}',
  over: 'تجاوز',
  '{amount} spent · no budget': 'أُنفق {amount} · بلا ميزانية',
  'No budget': 'بلا ميزانية',
  '{amount} this month': '{amount} هذا الشهر',
  '{name} budget': 'ميزانية {name}',
  'Not enough balance (available {amount}). Turn off "Paid from wallet" to only track it.':
    'الرصيد غير كافٍ (المتاح {amount}). أوقف خيار "الدفع من المحفظة" لتسجيله للمتابعة فقط.',
  '{count} of {total} digits entered': 'تم إدخال {count} من {total} أرقام',
  'Monthly limit': 'الحد الشهري',
  'Monthly limit for {name}': 'الحد الشهري لـ{name}',
  'Update budget': 'تحديث الميزانية',
  'Set budget': 'تحديد الميزانية',
  'Tap again to delete {name}': 'اضغط مرة أخرى لحذف {name}',
  'Delete category': 'حذف الفئة',
  'Category name': 'اسم الفئة',
  'New category name': 'اسم الفئة الجديدة',
  Icon: 'الأيقونة',
  'Icon {name}': 'أيقونة {name}',
  Colour: 'اللون',
  'Colour {name}': 'اللون {name}',
  'Add category': 'إضافة فئة',
  'Please enter a category name.': 'يرجى إدخال اسم الفئة.',
  'Category name is too long (40 characters max).': 'اسم الفئة طويل جدًا (40 حرفًا كحد أقصى).',
  'You already have a category with that name.': 'لديك بالفعل فئة بهذا الاسم.',
  'This category has expenses logged against it, so it cannot be deleted.':
    'هذه الفئة مسجّل عليها مصروفات، لذا لا يمكن حذفها.',

  // Contacts
  Contacts: 'جهات الاتصال',
  'People you send money to are saved here automatically.':
    'يُحفظ هنا تلقائيًا الأشخاص الذين ترسل إليهم الأموال.',
  'Add a contact': 'إضافة جهة اتصال',
  'Wallet ID or email to add': 'معرّف المحفظة أو البريد الإلكتروني للإضافة',
  'No Qirsh user has that wallet ID or email.':
    'لا يوجد مستخدم في قرش بهذا المعرّف أو البريد الإلكتروني.',
  'Already saved': 'محفوظ بالفعل',
  'Edit {name}': 'تعديل {name}',
  Nickname: 'اسم مستعار',
  'Nickname for {name}': 'اسم مستعار لـ{name}',
  'Tap again to remove': 'اضغط مرة أخرى للإزالة',
  'Save nickname': 'حفظ الاسم المستعار',
  'Nickname is too long (60 characters max).': 'الاسم المستعار طويل جدًا (60 حرفًا كحد أقصى).',

  // Profile
  Profile: 'الملف الشخصي',
  'Edit profile': 'تعديل الملف الشخصي',
  'Discard changes?': 'تجاهل التغييرات؟',
  'Your new name has not been saved.': 'لم يتم حفظ اسمك الجديد.',
  'Keep editing': 'متابعة التعديل',
  Discard: 'تجاهل',
  'Change profile photo': 'تغيير صورة الملف الشخصي',
  'Add profile photo': 'إضافة صورة الملف الشخصي',
  'Remove photo': 'إزالة الصورة',
  'Full name': 'الاسم الكامل',
  'Full Name': 'الاسم الكامل',
  'Your name': 'اسمك',
  'People see this name when you send them money.': 'يرى الآخرون هذا الاسم عندما ترسل إليهم أموالًا.',
  Email: 'البريد الإلكتروني',
  'Copy wallet ID': 'نسخ معرّف المحفظة',
  "Your email and wallet ID can't be changed.": 'لا يمكن تغيير بريدك الإلكتروني ومعرّف محفظتك.',
  'Save changes': 'حفظ التغييرات',
  'Please enter your name.': 'يرجى إدخال اسمك.',
  'Name is too long (100 characters max).': 'الاسم طويل جدًا (100 حرف كحد أقصى).',
  'Please choose a JPEG, PNG or WebP photo.': 'يرجى اختيار صورة بصيغة JPEG أو PNG أو WebP.',
  'That photo is too large (2 MB max). Choose a smaller one.':
    'هذه الصورة كبيرة جدًا (2 ميجابايت كحد أقصى). اختر صورة أصغر.',

  // Notifications and activity
  'No activity yet': 'لا يوجد نشاط بعد',
  'New.': 'جديد.',
  'Money received': 'تم استلام أموال',
  '{name} sent you {amount}.': 'أرسل إليك {name} مبلغ {amount}.',
  'Someone sent you {amount}.': 'أرسل إليك شخص ما {amount}.',
  'You received {amount}.': 'استلمت {amount}.',
  'You sent {amount} to {name}.': 'أرسلت {amount} إلى {name}.',
  'You sent {amount} to a contact.': 'أرسلت {amount} إلى جهة اتصال.',
  'Money added': 'تمت إضافة أموال',
  '{amount} was added to your wallet.': 'تمت إضافة {amount} إلى محفظتك.',
  'Expense paid': 'تم دفع مصروف',
  'Cash expense logged': 'تم تسجيل مصروف نقدي',
  '{amount} on {category} from your wallet.': '{amount} على {category} من محفظتك.',
  '{amount} on {category}.': '{amount} على {category}.',

  // Receive money
  'Receive Money': 'استلام أموال',
  'Send money to my Qirsh wallet: {address}': 'أرسل أموالًا إلى محفظتي في قرش: {address}',
  'Scan this QR code to send money to your wallet': 'امسح رمز QR هذا لإرسال أموال إلى محفظتك',
  'Your Wallet Address': 'عنوان محفظتك',
  'Copy address': 'نسخ العنوان',
  'Copied to clipboard!': 'تم النسخ!',
  'Share QR Code': 'مشاركة رمز QR',
  'Your QR code and wallet address are safe to share. Anyone can use them to send you money instantly.':
    'يمكنك مشاركة رمز QR وعنوان محفظتك بأمان، إذ يمكن لأي شخص استخدامهما لإرسال أموال إليك فورًا.',

  // Transaction details and receipts
  'Transaction Details': 'تفاصيل المعاملة',
  'Transaction not found': 'لم يتم العثور على المعاملة',
  "Couldn't create receipt": 'تعذّر إنشاء الإيصال',
  'Paid with': 'طريقة الدفع',
  'Cash (tracking only)': 'نقدًا (للتتبّع فقط)',
  Date: 'التاريخ',
  Time: 'الوقت',
  'Transaction ID': 'رقم المعاملة',
  Note: 'ملاحظة',
  Status: 'الحالة',
  'Qirsh wallet': 'محفظة قرش',
  'Balance after': 'الرصيد بعد العملية',
  'Download receipt as PDF': 'تنزيل الإيصال بصيغة PDF',
  'Share receipt': 'مشاركة الإيصال',
  'Qirsh receipt': 'إيصال قرش',
  'Transaction receipt': 'إيصال معاملة',
  'Generated {time}': 'أُنشئ في {time}',
  'Every qirsh counts': 'كل قرش بيفرق',
  'Sharing is not available on this device.': 'المشاركة غير متاحة على هذا الجهاز.',
  'Save or send receipt': 'حفظ الإيصال أو إرساله',

  // Analytics
  'This month ({month})': 'هذا الشهر ({month})',
  'Money In': 'الأموال الواردة',
  'Money Out': 'الأموال الصادرة',
  Net: 'الصافي',
  'Spending by Category': 'الإنفاق حسب الفئة',
  'No expenses this month': 'لا توجد مصروفات هذا الشهر',
  'Add an expense to see where your money goes.': 'أضف مصروفًا لترى أين تذهب أموالك.',
  'Monthly Spending': 'الإنفاق الشهري',

  // Transactions list
  All: 'الكل',
  'There are no income transactions to display.': 'لا توجد معاملات دخل لعرضها.',
  'There are no expense transactions to display.': 'لا توجد مصروفات لعرضها.',
  'There are no transfer transactions to display.': 'لا توجد تحويلات لعرضها.',
  'There are no transactions to display.': 'لا توجد معاملات لعرضها.',
  'Search name, category, note or amount': 'ابحث بالاسم أو الفئة أو الملاحظة أو المبلغ',
  'Search transactions': 'البحث في المعاملات',
  'Clear search': 'مسح البحث',
  'No Transactions Found': 'لم يتم العثور على معاملات',
  'Nothing matches “{query}”.': 'لا توجد نتائج تطابق “{query}”.',

  // Settings
  'Set up a fingerprint or Face ID in your phone settings first, then try again.':
    'فعّل البصمة أو بصمة الوجه من إعدادات هاتفك أولًا، ثم حاول مرة أخرى.',
  'Confirm your PIN to turn on fingerprint / Face ID for payments':
    'أكّد رقمك السري لتفعيل البصمة / بصمة الوجه للمدفوعات',
  'Money received alerts work in the Qirsh app on your phone.':
    'تعمل تنبيهات استلام الأموال في تطبيق قرش على هاتفك.',
  'Notifications are off': 'الإشعارات متوقفة',
  'Allow notifications for Qirsh in your phone settings to get alerts when you receive money.':
    'اسمح بإشعارات قرش من إعدادات هاتفك لتصلك تنبيهات عند استلام الأموال.',
  'Delete account': 'حذف الحساب',
  'Enter your PIN to permanently delete your Qirsh account':
    'أدخل رقمك السري لحذف حسابك في قرش نهائيًا',
  Preferences: 'التفضيلات',
  Theme: 'المظهر',
  'Dark mode': 'الوضع الداكن',
  'Light mode': 'الوضع الفاتح',
  'Set spending limits and add your own categories': 'حدّد حدود الإنفاق وأضف فئاتك الخاصة',
  'Save, rename or remove people you pay': 'احفظ الأشخاص الذين تدفع لهم أو أعد تسميتهم أو أزلهم',
  'Wallet currency': 'عملة المحفظة',
  'Money received alerts': 'تنبيهات استلام الأموال',
  'Not available on web': 'غير متاح على الويب',
  'Notify me while the app is open': 'نبّهني أثناء فتح التطبيق',
  Security: 'الأمان',
  'Fingerprint / Face ID': 'البصمة / بصمة الوجه',
  'Used to confirm payments': 'تُستخدم لتأكيد المدفوعات',
  'Not set up on this device': 'غير مفعّلة على هذا الجهاز',
  'Update your 6-digit payment PIN': 'حدّث رقمك السري للدفع المكوّن من 6 أرقام',
  'Required before you can send money': 'مطلوب قبل أن تتمكن من إرسال الأموال',
  Logout: 'تسجيل الخروج',
  'This permanently deletes your wallet, transaction history, budgets, categories and contacts. It cannot be undone. People you paid keep their own records of those payments.':
    'سيؤدي هذا إلى حذف محفظتك وسجل معاملاتك وميزانياتك وفئاتك وجهات اتصالك نهائيًا، ولا يمكن التراجع عنه. يحتفظ الأشخاص الذين دفعت لهم بسجلاتهم الخاصة لتلك المدفوعات.',
  'Your wallet still has {amount}. Send or spend it first.':
    'لا تزال محفظتك تحتوي على {amount}. أرسله أو أنفقه أولًا.',
  'Set a payment PIN first. It confirms that it is really you.':
    'أنشئ رقمًا سريًا للدفع أولًا، فهو يؤكد أنك صاحب الحساب.',
  'Delete my account': 'حذف حسابي',
  'Send or spend your remaining balance before deleting your account.':
    'أرسل رصيدك المتبقي أو أنفقه قبل حذف حسابك.',

  // Sign in and sign up
  'Welcome Back': 'مرحبًا بعودتك',
  'Sign in to continue to your account': 'سجّل الدخول للمتابعة إلى حسابك',
  Password: 'كلمة المرور',
  'Enter your password': 'أدخل كلمة المرور',
  'Forgot Password?': 'نسيت كلمة المرور؟',
  'Signing in...': 'جارٍ تسجيل الدخول...',
  'Sign In': 'تسجيل الدخول',
  "Don't have an account?": 'ليس لديك حساب؟',
  'Sign Up': 'إنشاء حساب',
  'Welcome to Qirsh': 'أهلًا بك في قرش',
  'Securely store and manage your money in one place. Send and receive payments instantly.':
    'احفظ أموالك وأدرها بأمان في مكان واحد، وأرسل المدفوعات واستلمها فورًا.',
  'Track Expenses': 'تتبّع مصروفاتك',
  'Monitor your spending with detailed analytics and insights. Set budgets for different categories.':
    'راقب إنفاقك بتحليلات ورؤى مفصّلة، وحدّد ميزانيات لفئات مختلفة.',
  'Secure & Safe': 'آمن ومحمي',
  'Bank-level security with biometric authentication. Your data is encrypted and protected.':
    'أمان بمستوى البنوك مع التحقق بالبصمة. بياناتك مشفّرة ومحمية.',
  'Please enter your full name.': 'يرجى إدخال اسمك الكامل.',
  'Please enter a valid email address.': 'يرجى إدخال بريد إلكتروني صحيح.',
  'Password must be at least {count} characters.': 'يجب ألا تقل كلمة المرور عن {count} أحرف.',
  'Password must contain at least one letter and one number.':
    'يجب أن تحتوي كلمة المرور على حرف واحد ورقم واحد على الأقل.',
  'Passwords do not match.': 'كلمتا المرور غير متطابقتين.',
  'Please accept the Terms of Service and Privacy Policy.':
    'يرجى الموافقة على شروط الخدمة وسياسة الخصوصية.',
  'Check your email': 'تحقق من بريدك الإلكتروني',
  'We sent a confirmation link to {email}. Confirm it, then sign in.':
    'أرسلنا رابط تأكيد إلى {email}. أكّده ثم سجّل الدخول.',
  'Create Account': 'إنشاء حساب',
  'Creating Account...': 'جارٍ إنشاء الحساب...',
  'Join us and start managing your finances': 'انضم إلينا وابدأ في إدارة أموالك',
  'John Doe': 'محمد أحمد',
  'Create a password': 'أنشئ كلمة مرور',
  'Confirm Password': 'تأكيد كلمة المرور',
  'Confirm your password': 'أكّد كلمة المرور',
  'I agree to the Terms of Service and Privacy Policy': 'أوافق على شروط الخدمة وسياسة الخصوصية',
  'Already have an account?': 'لديك حساب بالفعل؟',
  'Incorrect email or password.': 'البريد الإلكتروني أو كلمة المرور غير صحيحة.',
  'Please confirm your email before signing in.': 'يرجى تأكيد بريدك الإلكتروني قبل تسجيل الدخول.',
  'An account with this email already exists.': 'يوجد حساب بهذا البريد الإلكتروني بالفعل.',
  'Too many attempts. Please wait a moment and try again.':
    'محاولات كثيرة. يرجى الانتظار قليلًا ثم المحاولة مرة أخرى.',

  // Password reset
  'Reset password': 'إعادة تعيين كلمة المرور',
  'If an account exists for {email}, we sent a link to reset your password. Open it on this device to choose a new one. The link expires in an hour.':
    'إذا كان هناك حساب مرتبط بـ{email}، فقد أرسلنا رابطًا لإعادة تعيين كلمة المرور. افتحه على هذا الجهاز لاختيار كلمة مرور جديدة. تنتهي صلاحية الرابط خلال ساعة.',
  'Back to sign in': 'العودة إلى تسجيل الدخول',
  'Use a different email': 'استخدم بريدًا إلكترونيًا آخر',
  'Forgot your password?': 'نسيت كلمة المرور؟',
  "Enter the email you signed up with and we'll send you a link to choose a new password.":
    'أدخل البريد الإلكتروني الذي سجّلت به وسنرسل لك رابطًا لاختيار كلمة مرور جديدة.',
  'Sending...': 'جارٍ الإرسال...',
  'Send reset link': 'إرسال رابط إعادة التعيين',
  'This reset link has expired. Please request a new one.':
    'انتهت صلاحية رابط إعادة التعيين. يرجى طلب رابط جديد.',
  'This reset link is not valid.': 'رابط إعادة التعيين غير صالح.',
  'Open the reset link from your email on this device to continue.':
    'افتح رابط إعادة التعيين من بريدك الإلكتروني على هذا الجهاز للمتابعة.',
  'This reset link has expired or was already used. Please request a new one.':
    'انتهت صلاحية رابط إعادة التعيين أو سبق استخدامه. يرجى طلب رابط جديد.',
  'New password': 'كلمة المرور الجديدة',
  'Checking your reset link…': 'جارٍ التحقق من الرابط…',
  'Link not valid': 'الرابط غير صالح',
  'Request a new link': 'طلب رابط جديد',
  'Choose a new password': 'اختر كلمة مرور جديدة',
  'At least {count} characters, with a letter and a number.':
    '{count} أحرف على الأقل، تتضمن حرفًا ورقمًا.',
  'Confirm password': 'تأكيد كلمة المرور',
  'Repeat new password': 'أعد إدخال كلمة المرور الجديدة',
  'Save new password': 'حفظ كلمة المرور الجديدة',

  // Errors from the database functions
  'Your session has expired. Please sign in again.': 'انتهت جلستك. يرجى تسجيل الدخول مرة أخرى.',
  'Please enter a valid amount.': 'يرجى إدخال مبلغ صحيح.',
  'This amount is above the per-transfer limit.': 'هذا المبلغ أعلى من الحد المسموح للتحويل الواحد.',
  'You have reached your daily sending limit. Try again tomorrow.':
    'لقد بلغت حد الإرسال اليومي. حاول مرة أخرى غدًا.',
  'The note is too long (280 characters max).': 'الملاحظة طويلة جدًا (280 حرفًا كحد أقصى).',
  "You can't send money to yourself.": 'لا يمكنك إرسال أموال إلى نفسك.',
  "We couldn't find that recipient.": 'لم نتمكن من العثور على هذا المستلم.',
  "The recipient's wallet uses a different currency.": 'محفظة المستلم تستخدم عملة مختلفة.',
  "You don't have enough balance for this.": 'رصيدك لا يكفي لهذه العملية.',
  'That category no longer exists.': 'هذه الفئة لم تعد موجودة.',
  "We couldn't find your wallet. Please contact support.":
    'لم نتمكن من العثور على محفظتك. يرجى التواصل مع الدعم.',
  'Please confirm the payment with your PIN again.': 'يرجى تأكيد الدفع برقمك السري مرة أخرى.',
  'Your PIN confirmation expired. Please try again.':
    'انتهت صلاحية التأكيد بالرقم السري. يرجى المحاولة مرة أخرى.',
};
