# Copy pass on the Figma screens (2026-10-30)

Applied to page "DESIGN.md · screens" (Figma `pGqwXTsLhaGIUNlkD9zw9l`, 89:2), following [docs/ux-writing.md](../docs/ux-writing.md). App strings in `src/` are not changed yet; this table is the source when the screens are coded.

Facts checked in code before writing: code length 5 and validity 10 min (`src/lib/config.ts`), resend after 45 s (`src/app/signin/code/code-form.tsx`), invite 7 days, restore 30 days from list settings "جاهای حذف‌شده" and only for people allowed to delete (`src/lib/core/places.ts`), default permissions add/edit/visit = all, delete/invite = creator, delete may also be "none" (`src/lib/core/lists.ts`), deleting a type leaves its places untyped (`src/lib/core/types.ts`), links read from Google Maps, Neshan and Balad (`src/lib/core/links.ts`).

| Screen | Before | After | Guide rule |
|---|---|---|---|
| Welcome | جاهایی که می‌خواید با هم برید / یه لیست مشترک با دوستات، از کافه و رستوران تا جاهای دیدنی. / شروع کنیم / قبلاً ثبت‌نام کردم؟ ورود | کجا بریم؟ / یه لیست مشترک بساز تا جاهایی که می‌خواید با هم برید یادتون نره. / شروع کنیم / حساب داری؟ وارد شو | Owner's own copy (2026-10-30) |
| Sign in (email) | یه کد ۶ رقمی به ایمیلت می‌فرستیم؛ رمز عبور لازم نیست. · ورود با شماره موبایل · به‌زودی | removed (owner): the page title and «ارسال کد تأیید» already say it; phone sign-in does not exist yet | No copy that repeats what the screen shows |
| Sign in (email, phone) | با ادامه دادن، قوانین و حریم خصوصی رو می‌پذیری | … می‌پذیری. | Helper sentences end with a period |
| Email code | کد ۶ رقمی رو به این ایمیل فرستادیم: | کد ۵ رقمی رو به این ایمیل فرستادیم. تا ۱۰ دقیقه معتبره: | Code length and expiry from config; 6th box removed |
| Email code | ایمیل نیومد؟ پوشه‌ی اسپم رو هم نگاه کن | ایمیل نیومد؟ پوشهٔ اسپم رو هم نگاه کن. | Ezafe «ـهٔ», period |
| Email code · wrong | کد درست نیست | این کد درست نیست. دوباره وارد کن. | Name the field and the correction |
| SMS code | کد ۵ رقمی رو به … فرستادیم | … فرستادیم. | Period |
| Join invite | به لیست «با علی» بپیوندی و … جمع کنید | به لیست «با علی» بپیوند تا جاهایی که می‌خواید برید رو با هم جمع کنید. | Singular instruction, group activity |
| My lists | با کی می‌خوای بری بیرون؟ | آخر هفته کجا بریم؟ | Social moment; works for solo lists |
| Empty lists | یه لیست بساز و همراهت رو دعوت کن … | یه لیست بساز و جاهایی که می‌خوای بری رو اونجا جمع کن. بعداً می‌تونی بقیه رو هم دعوت کنی. | Do not assume a partner |
| Create list | بعد از ساخت لیست، می‌تونی همراهت رو با لینک دعوت کنی | بعد از ساخت لیست، می‌تونی بقیه رو با لینک دعوت به لیست بیاری. | Do not assume a partner |
| Profile | وقتی همراهم جا اضافه می‌کنه | هفته‌ای یک ایمیل یادآوری | Product truth: weekly reminder email |
| Error (full page) | به سرور وصل نشدیم / اینترنتت رو چک کن … چیزی از جاهات پاک نشده. | مشکلی پیش اومد / دوباره امتحان کن. | Unknown error: no diagnosis, no data promise |
| Unsubscribe | ایمیل‌ها خاموش شد / … صفحه‌ی «حساب من» … | ایمیل یادآوری خاموش شد / دیگه ایمیل یادآوری هفتگی برات نمی‌فرستیم. … صفحهٔ «حساب من» … | Say what was turned off |
| List (tab) | افزودن | افزودن جا | Include the object |
| No filter results | جایی با این فیلتر پیدا نشد / فیلتر «کافه» روی لیست شماست و هیچ جایی ندارد. | با فیلتر «کافه» جایی پیدا نشد / هنوز کافه‌ای توی این لیست نیست. | Name the scope; colloquial singular |
| Empty list | هنوز جایی اضافه نکردید / هر جایی که یادتون اومد … | هنوز جایی توی این لیست نیست / هر جایی که دوست داری بری رو اینجا اضافه کن تا وقت انتخاب جلوی چشمت باشه. | Empty-list pattern; singular |
| Place without location | یک جا موقعیت ندارد و روی نقشه نیست | یک جا موقعیت نداره و روی نقشه نیست | Colloquial |
| Map failed | لیست شما سر جاشه. اینترنت رو بررسی کنید. | لیست بدون نقشه هم کار می‌کنه. | No diagnosis of the user's internet |
| Filters | پاک کردن · فاصله | پاک کردن فیلترها · فاصلهٔ مستقیم | Object in action; distance is straight-line |
| Pick for us | از بین ۸ جای فیلترشده (همه) | از بین ۸ جا با فیلتر «همه» | Plain wording |
| Visited history | رفته‌ایم | رفته‌ها | Tab vocabulary |
| Delete confirm | «چیز فکتوری» حذف بشه؟ / این جا از لیست هر دوتون پاک می‌شه. تا ۳۰ روز می‌تونی برش گردونی. / حذف / بیخیال | «چیز فکتوری» از لیست حذف بشه؟ / این جا از لیست همهٔ اعضا حذف می‌شه. تا ۳۰ روز می‌تونی از تنظیمات لیست برش گردونی. / حذف جا / انصراف | Deletion template; «انصراف» |
| Add place | افزودن جای جدید · نشان، بلد، گوگل‌مپ و ... · جستجو | افزودن جا · از نشان، بلد یا گوگل‌مپ · جست‌وجو | Vocabulary; only supported links; spelling |
| No results (search) | چیزی پیدا نکردیم · از نشان، بلد، گوگل‌مپ یا اینستاگرام · روی نقشه پین بزن · مکان دقیق … | جایی با این اسم پیدا نکردیم · از نشان، بلد یا گوگل‌مپ · روی نقشه پین بذار · موقعیت دقیق … | Search pattern; Instagram links are not read; one verb; «موقعیت» |
| Search failed | اتصال برقرار نشد / اینترنتت رو چک کن … | جست‌وجو انجام نشد / دوباره امتحان کن، یا با لینک نقشه یا پین روی نقشه اضافه کن. | Search-failure pattern |
| Paste link, Pin drop | مکان … · تأیید مکان · اجازه‌ی دسترسی به موقعیت داده نشد. | موقعیت … · تأیید موقعیت · اجازهٔ دسترسی به موقعیتت داده نشد. پین رو خودت روی نقشه بذار. | «موقعیت» for position; give the next step |
| Place form | یادداشت · لینک اصلی (مثلاً ریل) · ذخیره در لیست سارا | یادداشت (اختیاری) · لینک اصلی (اختیاری) · ذخیره | Mark optional fields; standard action |
| Place details | ۲٫۱ کیلومتر از شما · اضافه شده توسط سارا · مسیریاب · حذف | فاصلهٔ مستقیم: ۲٫۱ کیلومتر · سارا اضافه کرده · مسیریابی · حذف جا | Straight-line distance; vocabulary |
| Mark visited | رفتیم! چطور بود؟ · ثبت | چطور بود؟ · ثبت بازدید | «!» only for «بریم!»; vocabulary |
| Place visited | ثبت‌شده توسط تو | خودت ثبت کردی | Colloquial |
| List settings | اعضا · سازنده‌ی لیست · چه کسی می‌تونه... · همه اعضا · علامت‌زدن «رفتیم» · second «دعوت عضو جدید» | اعضای لیست · سازندهٔ لیست · چه کسی می‌تونه… · همهٔ اعضا · ثبت «رفتیم» · ساختن لینک دعوت | Vocabulary; resolves the duplicate row name |
| Invite | دعوت هم‌سفر · لینک رو برای دوستت بفرست. هر کسی با این لینک ثبت‌نام کنه … · کپی · می‌تونی هر وقت لینک رو لغو کنی … | دعوت به لیست · لینک رو برای کسی که می‌خوای بفرست. هر کسی با این لینک وارد بشه … · کپی لینک · هر وقت بخوای می‌تونی لینک دعوت رو لغو کنی؛ بعد از اون دیگه کار نمی‌کنه. | No relationship assumed; «لینک دعوت» in revoke copy |
| Join invite · expired | این لینک منقضی شده / از دوستت بخواه لینک جدید بفرسته | این لینک دعوت دیگه معتبر نیست / از کسی که دعوتت کرده لینک جدید بگیر. | Expired-invite pattern |

## Open
- The delete sentence points to list settings, but the Figma "List settings" screen has no "جاهای حذف‌شده" section yet (the code has one). Add it when that screen is next touched.
- The «دعوت عضو جدید» action row stays; the permission row is now «ساختن لینک دعوت».
| Paste link | از لینک فقط مختصات خونده می‌شه؛ اسم و آدرس رو خودت می‌تونی ویرایش کنی. | removed (owner) | Repeats what the screen shows |
| Pin drop (+ location denied) | placeholder «اسم جا، مثلاً باروکال» | no placeholder | Placeholder rules 1 and 3 |
| Mark visited | placeholder «مثلاً چی سفارش دادید؟» | no placeholder | Placeholder rule 1 |
| Place form | label «لینک اصلی (اختیاری)», value `instagram.com/reel/…` | label «لینک (اختیاری)», empty with placeholder `https://…` (for the place's website or page; map links have their own input) | Placeholder rules 2 and 4 |
| Place details, Mark visited | row «ریل اینستاگرام» / «باز کردن لینک اصلی» | row shows the saved link's address (`instagram.com/…`) / «باز کردن لینک» | Show what is known, no claim about the page |
| Sample note (several screens) | «پاستاش تو ریل خیلی خوب بود، حتماً بریم!» | «پاستاش رو خیلی تعریف کرده بودن، حتماً بریم!» | No reel mention |
| Place details, Mark visited | heading «یادداشت (اختیاری)» (my earlier mistake) | «یادداشت» | «(اختیاری)» only on form fields |
