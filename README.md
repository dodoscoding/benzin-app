# Benzin App · Phase 1 (26–29 Aralık)

Telefon uygulamasının kullanacağı JSON API. Python 3.11, Django, Django REST Framework
ve SQLite ile tek sunucuda çalışır. Django kullanıcı yönetimi ve şema geçişlerini,
REST Framework girdi doğrulama ve erişim kontrolünü sağlar. SQLite yerel geliştirme ve
küçük pilot içindir. Birden fazla sunucuya geçmeden önce PostgreSQL'e taşıyın.

## Yerel çalıştırma

```sh
python3.11 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
export DJANGO_SECRET_KEY="$(python -c 'import secrets; print(secrets.token_urlsafe(64))')"
python manage.py migrate
python manage.py test
python manage.py runserver
```

Sağlık kontrolü GET /health/. Veritabanı için DATABASE_PATH, izin verilen alan
adları için virgülle ayrılmış ALLOWED_HOSTS kullanılır. Sunucuda sabit bir
DJANGO_SECRET_KEY sağlayın. Dış erişimde TLS sonlandırma ve istek sınırlama gerekir.

## Örnek akış

Tüm yollar /api/v1/ ile başlar. POST gövdeleri application/json kullanır.

1. POST auth/register/ ile kullanıcı oluşturun. POST auth/login/ aynı gövdeyi alır.
   `{"username":"driver","password":"<güçlü parola>"}`
2. Yanıttaki token değerini sonraki isteklerde `Authorization: Token <token>`
   başlığında gönderin. POST auth/logout/ anahtarı tüm cihazlar için iptal eder.
   Pilot sürümde hesap başına tek anahtar vardır ve otomatik süre sonu yoktur.
3. POST vehicles/ ile araç oluşturun.
   `{"name":"City","capacity_l":50,"l_per_100km":8,"level_l":25}`
4. Dönen id ile POST vehicles/{id}/readings/ çağırın.
   `{"revision":0,"provider":"manual","payload":{"distance_km":100,"added_l":3}}`
   Sonuç 20 L, %40, 250 km ve revision 1. Ondalık yanıt alanları metindir.
5. Ölçümle düzeltmek için aynı yola `{"revision":1,"payload":{"level_l":18}}`
   gönderin. Her işlemde en son revision kullanılmalı. 409 durumunda aracı
   yeniden okuyun ve işlemin geçmişte olup olmadığını kontrol edin.
6. GET vehicles/, GET vehicles/{id}/ ve GET vehicles/{id}/readings/ ile
   araçları ve işlem geçmişini okuyun. Listeler sayfa başına 50 kayıt döner.
   DELETE vehicles/{id}/ aracı ve geçmişini siler.

## Tasarım ve sınırlar

- User 1:N Vehicle 1:N Reading. Vehicle güncel durumu, Reading ilk doluluk
  dahil her değişikliğin sonucunu saklar. Araç ve sürüm ikilisi benzersizdir.
  Durum ve geçmiş aynı işlemde yazılır. Araç profili oluşturulduktan sonra sabittir.
- core/engine.py bağımsız hesaplama modülüdür. Kalan litre =
  max(0, önceki litre − km × L/100 km ÷ 100) + eklenen litre.
  Menzil = kalan litre × 100 ÷ tüketim. Kapasite aşılırsa 400 döner.
  Sabit ortalamaya dayanan tahmindir. Sensör ölçümü veya garanti edilen menzil değildir.
- core/providers.py içinde Provider.normalize ham veriyi Change nesnesine çevirir.
  Yeni adaptörleri PROVIDERS içine kaydedin. Şimdilik manuel giriş desteklenir.
  GPS, OBD-II ve üçüncü taraf araç katalogları bağlı değildir.
- core/service.py işlem sınırını ve sürüm kontrolünü yönetir.
  core/models.py ve core/migrations/ veritabanı şemasını tanımlar.

## Teslim

GitHub Actions her push ve PR için şemayı, geçişleri ve testleri kontrol eder.
main başarılı olunca Docker imajını oluşturur, /health/ kontrolü yapar ve sıkıştırılmış
imajı 7 günlük Actions çıktısı olarak saklar. Canlı sunucuya otomatik dağıtım yoktur.
İmajı `docker load -i benzin-api.tar.gz` ile yükleyin. /data için kalıcı birim bağlayın.

```sh
docker build -t benzin-api .
docker run --rm -p 127.0.0.1:8000:8000 -e DJANGO_SECRET_KEY -v benzin-data:/data benzin-api
```
