# YouTube Link Catcher

YouTube sayfalarında görünür video bağlantılarını yakalayan ve kopyalanmasına olanak tanıyan bir Chrome eklentisi.

## Özellikler

- YouTube sayfalarındaki tüm video bağlantılarını tarar
- Bağlantıları tek tıkla kopyala
- NotebookLM'e doğrudan aktarım desteği
- Playlist ve zaman parametrelerini koruma seçeneği

## Kurulum

1. Bu klasörü bilgisayarınıza indirin
2. Chrome'da `chrome://extensions/` adresini açın
3. Sağ üst köşedeki "Geliştirici modu"nı etkinleştirin
4. "Paketlenmemiş öğe yükle" butonuna tıklayın
5. İndirdiğiniz klasörü seçin

## Kullanım

1. YouTube'da bir sayfa açın
2. Eklenti simgesine tıklayın
3. "Tara" butonuna basarak sayfadaki bağlantıları yakalayın
4. "Kopyala" ile bağlantıları panoya kopyalayın
5. NotebookLM'e aktarmak için önce NotebookLM'de bir sayfa oluşturun, ardından eklentiye dönüp "NotebookLM'e Aktar" butonuna basın

## İzinler

- `activeTab`: Mevcut sekmedeki içeriği taramak için
- `tabs`: Sekme bilgilerine erişmek için
- `scripting`: İçerik scriptlerini çalıştırmak için

## Host İzinleri

- `youtube.com/*` - YouTube sayfalarında çalışır
- `youtu.be/*` - YouTube kısa linklerinde çalışır
- `notebooklm.google.com/*` - NotebookLM entegrasyonu için

## Dosya Yapısı

```
├── manifest.json      - Eklenti yapılandırması
├── popup.html         - Açılır pencere arayüzü
├── popup.js           - Popup mantığı
├── popup.css          - Popup stilleri
├── content.js         - YouTube sayfa scripti
├── notebooklm-content.js - NotebookLM entegrasyon scripti
└── cat.png            - Eklenti simgesi
```
