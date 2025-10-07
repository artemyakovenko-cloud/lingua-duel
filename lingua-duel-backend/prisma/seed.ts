import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

type Item = { from: string; to: string; level: string };
const A1 = 'A1', A2 = 'A2';
const words: Item[] = [];
const add = (from: string, to: string, level = A1) => words.push({ from, to, level });

// Люди, сім’я
[
  ["man","чоловік"],["woman","жінка"],["boy","хлопчик"],["girl","дівчинка"],
  ["child","дитина"],["family","сім'я"],["friend","друг"],["people","люди"],
  ["name","ім'я"],["person","особа"],["mother","мати"],["father","батько"],
  ["brother","брат"],["sister","сестра"],["son","син"],["daughter","дочка"]
].forEach(([a,b])=>add(a as string,b as string,A1));

// Місця
[
  ["city","місто"],["town","містечко"],["village","село"],["country","країна"],
  ["street","вулиця"],["house","дім"],["apartment","квартира"],["room","кімната"],
  ["school","школа"],["university","університет"],["office","офіс"],["shop","магазин"],
  ["market","ринок"],["restaurant","ресторан"],["hotel","готель"],["bank","банк"]
].forEach(([a,b])=>add(a as string,b as string,A1));

// Предмети вдома
[
  ["table","стіл"],["chair","стілець"],["bed","ліжко"],["sofa","диван"],
  ["window","вікно"],["door","двері"],["kitchen","кухня"],["bathroom","ванна"],
  ["toilet","туалет"],["shower","душ"],["lamp","лампа"],["TV","телевізор"],
  ["computer","комп'ютер"],["phone","телефон"],["book","книга"],["pen","ручка"]
].forEach(([a,b])=>add(a as string,b as string,A1));

// Їжа і напої
[
  ["food","їжа"],["drink","напій"],["water","вода"],["tea","чай"],["coffee","кава"],
  ["milk","молоко"],["bread","хліб"],["butter","масло"],["cheese","сир"],["egg","яйце"],
  ["meat","м'ясо"],["chicken","курка"],["fish","риба"],["rice","рис"],["soup","суп"],["salad","салат"],
  ["apple","яблуко"],["banana","банан"],["orange","апельсин"],["strawberry","полуниця"],
  ["tomato","помідор"],["potato","картопля"],["carrot","морква"],["onion","цибуля"]
].forEach(([a,b])=>add(a as string,b as string,A1));

// Транспорт
[
  ["car","автомобіль"],["bus","автобус"],["train","потяг"],["plane","літак"],
  ["bicycle","велосипед"],["airport","аеропорт"],["station","станція"],["ticket","квиток"],
  ["road","дорога"],["bridge","міст"],["map","карта"],["travel","подорож"]
].forEach(([a,b])=>add(a as string,b as string,A1));

// Час і погода
[
  ["time","час"],["day","день"],["night","ніч"],["morning","ранок"],["evening","вечір"],
  ["today","сьогодні"],["yesterday","вчора"],["tomorrow","завтра"],
  ["week","тиждень"],["month","місяць"],["year","рік"],
  ["spring","весна"],["summer","літо"],["autumn","осінь"],["winter","зима"],
  ["sun","сонце"],["rain","дощ"],["snow","сніг"],["wind","вітер"],["weather","погода"]
].forEach(([a,b])=>add(a as string,b as string,A1));

// Займенники та числа
[
  ["i","я"],["you","ти"],["he","він"],["she","вона"],["we","ми"],["they","вони"],
  ["me","мене"],["him","його"],["her","її"],["us","нас"],["them","їх"],
  ["my","мій"],["your","твій"],["our","наш"],["their","їхній"],
  ["one","один"],["two","два"],["three","три"],["four","чотири"],["five","п'ять"],
  ["six","шість"],["seven","сім"],["eight","вісім"],["nine","дев'ять"],["ten","десять"],
  ["twenty","двадцять"],["thirty","тридцять"],["hundred","сто"]
].forEach(([a,b])=>add(a as string,b as string,A1));

// Дієслова
[
  ["be","бути"],["have","мати"],["do","робити"],["go","йти"],["come","приходити"],
  ["get","отримувати"],["give","давати"],["take","брати"],["see","бачити"],["say","казати"],
  ["ask","питати"],["answer","відповідати"],["need","потребувати"],["want","хотіти"],
  ["like","подобатися"],["love","любити"],["work","працювати"],["study","вчитися"],["learn","вивчати"],
  ["play","грати"],["open","відкривати"],["close","закривати"],["start","починати"],["finish","закінчувати"],
  ["help","допомагати"],["try","пробувати"],["use","використовувати"],["think","думати"],["know","знати"],
  ["remember","пам'ятати"],["forget","забувати"],["eat","їсти"],["drink","пити"],
  ["read","читати"],["write","писати"],["call","дзвонити"],["wait","чекати"],["meet","зустрічати"],
  ["drive","керувати"],["buy","купувати"],["sell","продавати"],["pay","платити"],["clean","прибирати"],
  ["wash","мити"],["build","будувати"],["show","показувати"],["listen","слухати"],["hear","чути"],
  ["smile","усміхатись"],["laugh","сміятись"],["cry","плакати"],["sleep","спати"]
].forEach(([a,b])=>add(a as string,b as string,A1));

// Прикметники
[
  ["good","добрий"],["bad","поганий"],["new","новий"],["old","старий"],
  ["big","великий"],["small","маленький"],["long","довгий"],["short","короткий"],
  ["fast","швидкий"],["slow","повільний"],["hot","гарячий"],["cold","холодний"],
  ["easy","легкий"],["difficult","складний"],["beautiful","красивий"],["happy","щасливий"],
  ["sad","сумний"],["clean","чистий"],["dirty","брудний"],["important","важливий"],["interesting","цікавий"]
].forEach(([a,b])=>add(a as string,b as string,A2));

async function main() {
  await prisma.user.upsert({
    where: { id: '00000000-0000-0000-0000-000000000001' },
    update: {},
    create: { id: '00000000-0000-0000-0000-000000000001', nickname: 'tester' }
  });

  const seen = new Set<string>();
  for (const it of words) {
    const k = `${it.from}__${it.to}`;
    if (seen.has(k)) continue;
    seen.add(k);
    await prisma.word.upsert({
      where: { textFrom_textToCorrect_unique: { textFrom: it.from, textToCorrect: it.to } },
      update: {},
      create: {
        langFrom: 'en',
        langTo: 'uk',
        textFrom: it.from,
        textToCorrect: it.to,
        distractors: [],
        level: it.level,
      },
    });
  }
  console.log('Seeded words:', seen.size);
}

main().finally(() => prisma.$disconnect());