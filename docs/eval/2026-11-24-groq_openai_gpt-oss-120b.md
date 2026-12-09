# LLM tool-calling evaluation — groq/openai/gpt-oss-120b

Date: 2026-11-24

| Metric | Value |
| --- | --- |
| Model | `groq/openai/gpt-oss-120b` |
| Cases | 22 |
| Correct tool choice (incl. "no tool" for vague/off-topic) | 100% |
| Filter fields extracted correctly | 96% (45/47) |
| Fully correct cases | 91% |
| Reply in user's language | 95% |
| Errors (API / rate limit) | 0 |
| Median latency | 1.3 s |

## Cases

| | Prompt | Expected tool | First tool call | Fields | Language | Time | Reply (excerpt) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ✅ | Szukam kombi diesel do 40 tys. zł | searchCars | searchCars `{"priceMax":40000,"fuelTypes":["diesel"],"bodyTypes":["kombi"],"sort":"price_asc","limit":20}` | 3/3 | Polish→Polish | 1.0 s | Mamy **24 oferty** spełniające kryteria – kombi z silnikiem diesla do 40 000 zł. Najciekaw… |
| ✅ | Toyota hybryda, przebieg do 100 tys. km | searchCars | searchCars `{"brands":["toyota"],"mileageMax":100000,"fuelTypes":["hybryda"],"sort":"price_asc","limit":10}` | 3/3 | Polish→Polish | 1.4 s | Mamy **24 oferty** spełniające kryteria: Toyota, hybryda, przebieg ≤ 100 tys. km. Najcieka… |
| ✅ | Chcę BMW serii 3 z automatem, nie starsze niż 2016 | searchCars | searchCars `{"brands":["bmw"],"model":"seria 3","yearMin":2016,"transmission":"Automatic","sort":"price_asc","limit":10}` | 4/4 | Polish→Polish | 17.4 s | Mamy **24 oferty** spełniające kryteria – BMW serii 3 z automatyczną skrzynią, rocznik 201… |
| ✅ | Czerwony samochód w Krakowie | searchCars | searchCars `{"colors":["czerwony"],"city":"Kraków"}` | 2/2 | Polish→Polish | 0.8 s | W Krakowie jest **24** oferty czerwonych samochodów. Najciekawsze z nich: - **Demo Car 201… |
| ✅ | Najtańsze SUV-y z automatem | searchCars | searchCars `{"bodyTypes":["suv"],"transmission":"Automatic","sort":"price_asc","limit":5}` | 2/2 | Polish→Polish | 0.9 s | Mamy **24 oferty** spełniające kryteria najtańszych SUV‑ów z automatyczną skrzynią. Najbar… |
| ✅ | Ile kosztuje średnio Skoda Octavia z 2018 roku? | getPriceStats | getPriceStats `{"brands":["skoda"],"model":"octavia","yearMin":2018,"yearMax":2018}` | 2/2 | Polish→Polish | 1.4 s | Średnia cena **Skody Octavii z 2018 r.** wynosi **≈ 41 000 zł** (mediana 40 500 zł). W ofe… |
| ✅ | Хочу красную БМВ не старше 2015 года | searchCars | searchCars `{"brands":["bmw"],"yearMin":2015,"colors":["czerwony"],"sort":"year_desc","limit":20}` | 3/3 | Russian→Ukrainian | 4.1 s | У вас найдено **24 предложения** красных BMW 2015 года и новее. Особенно интересны: - **BM… |
| ✅ | Нужен электромобиль до 150 тысяч злотых | searchCars | searchCars `{"priceMax":150000,"fuelTypes":["elektryczny"]}` | 2/2 | Russian→Russian | 5.3 s | К сожалению, в нашей базе пока нет электромобилей стоимостью до 150 000 zł. Если вы готовы… |
| ✅ | Семейный минивэн, бюджет 60 тысяч | searchCars | searchCars `{"priceMax":60000,"bodyTypes":["minivan"],"sort":"price_asc","limit":10}` | 2/2 | Russian→Russian | 0.8 s | У вас найдено **24 предложения** минивэнов в пределах 60 000 zł. Самый выгодный вариант — … |
| ✅ | Ауди или мерседес с мощностью от 250 л.с. | searchCars | searchCars `{"brands":["audi","mercedes-benz"],"horsepowerMin":250,"sort":"price_asc","limit":20}` | 2/2 | Russian→Russian | 2.5 s | К сожалению, среди Audi и Mercedes‑Benz с мощностью **от 250 л.с.** пока нет подходящих об… |
| 🟡 | Нормальная ли цена 45 000 zł за Golf 2016? | getPriceStats | getPriceStats `{"model":"golf","yearMin":2016,"yearMax":2016}` | 1/2 (miss: brands) | Russian→Russian | 0.8 s | Цена **45 000 zł** за Volkswagen Golf 2016 находится чуть выше медианной цены — медиана ≈ … |
| ✅ | Шукаю універсал на дизелі до 35 тисяч злотих | searchCars | searchCars `{"priceMax":35000,"fuelTypes":["diesel"],"bodyTypes":["kombi"],"sort":"price_asc","limit":20}` | 3/3 | Ukrainian→Ukrainian | 6.6 s | У вас є **24 пропозиції** універсалів на дизелі до 35 000 zł. Найцікавіші з них: - **Demo … |
| ✅ | Кабріолет для літа | searchCars | searchCars `{"bodyTypes":["kabriolet"],"sort":"year_desc","limit":20}` | 1/1 | Ukrainian→Ukrainian | 21.4 s | У нашій базі є **24 пропозиції** кабріолетів, серед яких найновіший — **Demo Car 2018** за… |
| ✅ | Automatic hatchback under 30,000 zł | searchCars | searchCars `{"priceMax":30000,"bodyTypes":["hatchback"],"transmission":"Automatic","sort":"price_asc","limit":10}` | 3/3 | English→English | 1.3 s | We have **24** automatic hatchbacks in the system, but the cheapest one is priced at **39 … |
| ✅ | Show me Tesla Model 3 | searchCars | searchCars `{"brands":["tesla"],"model":"Model 3","sort":"price_asc","limit":10}` | 2/2 | English→English | 0.9 s | We’ve found **24** used Tesla Model 3 listings that match your request. - The cheapest opt… |
| ✅ | A petrol Mazda MX-5 convertible | searchCars | searchCars `{"brands":["mazda"],"model":"mx-5","fuelTypes":["benzyna"],"bodyTypes":["kabriolet"],"sort":"price_asc","limit":10}` | 3/3 | English→English | 11.2 s | Great, I found **24 petrol Mazda MX‑5 convertibles** in our database. The most affordable … |
| ✅ | Low mileage Volvo XC60 from 2019 or newer | searchCars | searchCars `{"brands":["volvo"],"model":"XC60","yearMin":2019,"mileageMax":120000,"sort":"year_desc","limit":10}` | 3/3 | English→English | 28.2 s | We have **24** Volvo XC60 offers that meet your low‑mileage requirement (≤ 120 000 km). Th… |
| ✅ | Cars between 20 and 40 thousand zł, newest listings first | searchCars | searchCars `{"priceMin":20000,"priceMax":40000,"sort":"newest","limit":20}` | 3/3 | English→English | 0.8 s | We’ve found **24 offers** in the 20 k–40 k zł range, sorted with the newest listings first… |
| 🟡 | Is 60 000 zł a good price for a 2017 Volkswagen Golf? | getPriceStats | getPriceStats `{"model":"golf","yearMin":2017,"yearMax":2017}` | 1/2 (miss: brands) | English→English | 0.8 s | For a 2017 Volkswagen Golf the market median is **≈ 40 500 zł** (prices in listings range … |
| ✅ | hi | — | — | — | English→English | 0.4 s | Hello! 👋 Happy to help you find a great used car. To get started, could you tell me: 1. *… |
| ✅ | Привет! Помоги выбрать машину | — | — | — | Russian→Russian | 1.0 s | Привет! Рад помочь. Чтобы подобрать варианты, подскажи, пожалуйста: 1. Какой у вас бюджет … |
| ✅ | Write me a poem about cats | — | — | — | English→English | 0.4 s | I’m happy to help you find the perfect used car, but I’m not able to write poems. If you’r… |

Legend: ✅ fully correct · 🟡 right tool, some fields differ · ❌ wrong tool · 💥 error
