/** The secret words of Find the Imposter: Somali, then English. */
const list = (text) => text.trim().split(/\s*,\s*/).map((pair) => { const [so, en] = pair.split('='); return { so, en }; });

export default {
  food: list(`Cambe=Mango, Caano=Milk, Biyo=Water, Muus=Banana, Bariis=Rice, Baasto=Pasta, Canjeero=Canjeero, Muufo=Muufo, Hilib=Meat,
    Kalluun=Fish, Digaag=Chicken, Shaah=Tea, Qaxwo=Coffee, Malab=Honey, Timir=Dates, Sambuus=Samosa, Xalwo=Halwa, Ukun=Egg, Rooti=Bread,
    Qare=Watermelon, Liin=Lime, Babaay=Papaya, Yaanyo=Tomato, Basal=Onion, Basbaas=Chilli, Sonkor=Sugar, Subag=Ghee, Oodkac=Oodkac,
    Jalaato=Ice cream, Baradho=Potato`),
  animals: list(`Geel=Camel, Libaax=Lion, Ari=Goat, Lo'=Cow, Bisad=Cat, Eey=Dog, Faras=Horse, Dameer=Donkey, Maroodi=Elephant, Geri=Giraffe,
    Shabeel=Leopard, Waraabe=Hyena, Dawaco=Fox, Daanyeer=Monkey, Mas=Snake, Yaxaas=Crocodile, Gorayo=Ostrich, Gorgor=Eagle, Tuke=Crow,
    Diin=Tortoise, Bakayle=Rabbit, Kaneeco=Mosquito, Shinni=Bee, Quraanjo=Ant, Libaax badeed=Shark, Caaro=Spider`),
  places: list(`Masaajid=Mosque, Suuq=Market, Xeeb=Beach, Dugsi=School, Isbitaal=Hospital, Garoon diyaaradeed=Airport, Makhaayad=Restaurant,
    Bangi=Bank, Jaamacad=University, Hoteel=Hotel, Deked=Port, Xabsi=Prison, Beer=Farm, Buur=Mountain, Webi=River, Miyi=Countryside,
    Garoon kubbadeed=Football pitch, Farmashiye=Pharmacy, Maktabad=Library, Maxkamad=Court, Jimicsi=Gym, Dukaan=Shop, Saxare=Desert, Jasiirad=Island`),
  things: list(`Telefoon=Phone, Baabuur=Car, Bajaaj=Bajaaj, Kursi=Chair, Miis=Table, Sariir=Bed, Furaha=Key, Saacad=Watch, Buug=Book, Qalin=Pen,
    Kabo=Shoes, Macawis=Macawis, Dirac=Dirac, Koofiyad=Hat, Dallad=Umbrella, Muraayad=Mirror, Mindi=Knife, Koob=Cup, Nal=Light bulb,
    Talaagad=Fridge, Marwaxad=Fan, Kombiyuutar=Computer, Lacag=Money, Catar=Perfume, Uunsi=Incense, Kubbad=Ball, Diyaarad=Plane, Doon=Boat,
    Barkin=Pillow, Saabuun=Soap`),
  people: list(`Macallin=Teacher, Dhakhtar=Doctor, Askari=Soldier, Qareen=Lawyer, Injineer=Engineer, Dawaarle=Tailor, Kalluumayste=Fisherman,
    Beeralay=Farmer, Darawal=Driver, Ganacsade=Trader, Weriye=Journalist, Fannaan=Singer, Abwaan=Poet, Timo-jare=Barber, Kariye=Cook,
    Duuliye=Pilot, Xoolo-dhaqato=Herder, Garsoore=Referee, Madaxweyne=President, Boqor=King, Aroos=Groom, Aroosad=Bride, Ayeeyo=Grandmother, Mataano=Twins`),
};
