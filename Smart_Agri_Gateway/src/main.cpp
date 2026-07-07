#include <Arduino.h>
#include <WiFi.h>
#include <Firebase_ESP_Client.h>
#include <addons/TokenHelper.h>
#include <addons/RTDBHelper.h>
#include <DHT.h>
#include <ThingSpeak.h>

#define DHTPIN 15
#define DHTTYPE DHT22

#define PUMP_PIN 2
#define FAN_PIN 4
#define SOIL_PIN 34
#define LIGHT_PIN 5

#define SW1_PIN 12
#define SW2_PIN 14

DHT dht(DHTPIN, DHTTYPE);

#define WIFI_SSID "Wokwi-GUEST"
#define WIFI_PASSWORD ""
#define API_KEY "AIzaSyCwvV2Lfx7NU8iz--kIo1TSdN1dc1Au6as"
#define DATABASE_URL "smart-agriculture-ea544-default-rtdb.firebaseio.com"

String current_farm = "farm1"; 
unsigned long SECRET_CH_ID;
const char* SECRET_WRITE_APIKEY;

WiFiClient client;
FirebaseData fbdo;
FirebaseAuth auth;
FirebaseConfig config;

unsigned long previousMillisFB = 0;
unsigned long previousMillisTS = 0;
unsigned long previousMillisControl = 0; 

const long intervalFB = 5000;    
const long intervalTS = 20000;    
const long intervalControl = 1500; 

void setFarmConfig(String farm) {
    if(farm == "farm1") {
        SECRET_CH_ID = 3405607;
        SECRET_WRITE_APIKEY = "F1MFOWPKMYQJ7KWI";
    } else if(farm == "farm2") {
        SECRET_CH_ID = 3413489;
        SECRET_WRITE_APIKEY = "6RYESULGOWM3J3TC";
    } else if(farm == "farm3") {
        SECRET_CH_ID = 3413490;
        SECRET_WRITE_APIKEY = "OY0R7SDD0EBMIXG2";
    }
}

void setup() {
  Serial.begin(115200);
  delay(3000); 
  Serial.println("\n--- HỆ THỐNG SMART AGRI BẮT ĐẦU KHỞI ĐỘNG ---");
  
  dht.begin();
  
  pinMode(PUMP_PIN, OUTPUT);
  pinMode(FAN_PIN, OUTPUT);
  pinMode(LIGHT_PIN, OUTPUT);
  
  analogWrite(PUMP_PIN, 0);
  analogWrite(FAN_PIN, 0);
  digitalWrite(LIGHT_PIN, LOW);

  pinMode(SW1_PIN, INPUT_PULLUP);
  pinMode(SW2_PIN, INPUT_PULLUP);

  pinMode(SOIL_PIN, INPUT);

  setFarmConfig(current_farm);

  Serial.print("Connecting to WiFi");
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  while (WiFi.status() != WL_CONNECTED) {
    Serial.print("."); delay(300);
  }
  Serial.println("\n[OK] WiFi Connected!");

  ThingSpeak.begin(client);
  config.api_key = API_KEY;
  config.database_url = DATABASE_URL;
  config.signer.test_mode = true; 
  
  Firebase.begin(&config, &auth);
  Firebase.reconnectWiFi(true);
  Serial.println("[OK] Kết nối Firebase thành công (Chế độ Test Mode)");
}

void loop() {
  int state1 = digitalRead(SW1_PIN);
  int state2 = digitalRead(SW2_PIN);
  String target_farm = "farm1"; 
  
  if (state1 == LOW && state2 == HIGH) {
      target_farm = "farm2"; 
  } else if (state1 == HIGH && state2 == LOW) {
      target_farm = "farm3"; 
  }

  if (current_farm != target_farm) {
      current_farm = target_farm;
      setFarmConfig(current_farm);
      Serial.println("\n[SYSTEM] >>> ĐÃ CHUYỂN KÊNH DỮ LIỆU SANG: " + current_farm);
  }

  unsigned long currentMillis = millis();
  float t = dht.readTemperature();
  float h = dht.readHumidity();
  
  int rawValue = analogRead(SOIL_PIN);
  int soil_moisture = map(rawValue, 0, 4095, 0, 100);
  soil_moisture = constrain(soil_moisture, 0, 100);

  if (currentMillis - previousMillisFB >= intervalFB) {
    previousMillisFB = currentMillis;
    if (!isnan(t) && !isnan(h)) {
      Firebase.RTDB.setFloat(&fbdo, "farms/" + current_farm + "/nhietdo", t);
      Firebase.RTDB.setFloat(&fbdo, "farms/" + current_farm + "/doam", h);
      Firebase.RTDB.setInt(&fbdo, "farms/" + current_farm + "/doamdat", soil_moisture);
    }
  }

  if (currentMillis - previousMillisTS >= intervalTS) {
    previousMillisTS = currentMillis;
    if (!isnan(t) && !isnan(h)) {
      ThingSpeak.setField(1, t);
      ThingSpeak.setField(2, h);
      ThingSpeak.setField(3, soil_moisture);
      int httpCode = ThingSpeak.writeFields(SECRET_CH_ID, SECRET_WRITE_APIKEY);
      if (httpCode == 200) {
        Serial.println("[OK] Đã đẩy dữ liệu lên ThingSpeak");
      }
    }
  }

  if (currentMillis - previousMillisControl >= intervalControl) {
    previousMillisControl = currentMillis;

    int auto_mode = 0;
    float temp_max = 35.0; 
    int soil_min = 40;

    if (Firebase.RTDB.getInt(&fbdo, "farms/" + current_farm + "/auto_mode")) auto_mode = fbdo.to<int>();
    if (Firebase.RTDB.getFloat(&fbdo, "farms/" + current_farm + "/thresholds/temp_max")) temp_max = fbdo.to<float>();
    if (Firebase.RTDB.getInt(&fbdo, "farms/" + current_farm + "/thresholds/soil_min")) soil_min = fbdo.to<int>();

    if (auto_mode == 1) {
      int auto_pump_val = (soil_moisture < soil_min) ? 80 : 0; 
      int auto_fan_level = (t > temp_max) ? 3 : 0;             

      analogWrite(PUMP_PIN, map(auto_pump_val, 0, 100, 0, 255));
      analogWrite(FAN_PIN, map(auto_fan_level, 0, 3, 0, 255));

      Firebase.RTDB.setInt(&fbdo, "farms/" + current_farm + "/maybom", auto_pump_val);
      Firebase.RTDB.setInt(&fbdo, "farms/" + current_farm + "/quat", auto_fan_level);

    } else {
      if (Firebase.RTDB.getInt(&fbdo, "farms/" + current_farm + "/maybom")) {
        int pump_val = fbdo.to<int>();
        analogWrite(PUMP_PIN, map(pump_val, 0, 100, 0, 255));
      }
      if (Firebase.RTDB.getInt(&fbdo, "farms/" + current_farm + "/quat")) {
        int fan_level = fbdo.to<int>();
        analogWrite(FAN_PIN, map(fan_level, 0, 3, 0, 255));
      }
    }
    
    if (Firebase.RTDB.getInt(&fbdo, "farms/" + current_farm + "/den")) {
      digitalWrite(LIGHT_PIN, fbdo.to<int>() == 1 ? HIGH : LOW);
    }
  }
}