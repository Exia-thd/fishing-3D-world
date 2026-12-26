using System;
using UnityEngine;

namespace AbyssalHorizon.Ecosystem
{
    public enum TidalStage
    {
        SlackLow,
        Incoming,
        SlackHigh,
        Outgoing
    }

    public enum WeatherFrontPhase
    {
        PostFrontHighClear,
        StableFair,
        PreFrontFalling,
        ActiveStormFront
    }

    /// <summary>
    /// Scientific Environmental & Solunar Engine:
    /// - 3D water column temperature with summer Thermocline layer
    /// - Dissolved Oxygen (inversely tied to temperature + pre-dawn aquatic respiration dip)
    /// - 3-6 hour Barometric pressure trend orchestrating cloud cover, light attenuation, and wind
    ///   (reflecting empirical fisheries research: light + wind fronts trigger feeding, not static hPa alone)
    /// - Tidal stage modifying 2D Current Flow Map
    /// - Solunar Major/Minor activity multipliers (multiplicative probability, never binary on/off).
    /// </summary>
    public sealed class EcoWeatherSubsystem : MonoBehaviour
    {
        [Header("Geographic & Time State")]
        [SerializeField] private float _latitudeDeg = 11.1167f;
        [SerializeField] private float _longitudeDeg = 107.0833f;
        [Range(0f, 24f)] [SerializeField] private float _timeOfDayHours = 6.5f;
        [SerializeField] private float _timeScaleMinutesPerRealSec = 0.5f;
        [SerializeField] private float _lunarDay0To29 = 14.5f; // Full moon spring tide!

        [Header("Hydrology & Climate Baseline")]
        [SerializeField] private float _surfaceWaterTempC = 27.5f;
        [SerializeField] private float _thermoclineDepthM = 7.5f;
        [SerializeField] private float _deepWaterTempC = 17.0f;
        [SerializeField] private float _salinityPPT = 0.2f;
        [Range(0f, 1f)] [SerializeField] private float _turbidity01 = 0.32f;

        [Header("Barometric Front & Wind (3-6h Trend)")]
        [SerializeField] private float _barometricHpa = 1011.5f;
        [SerializeField] private float _barometricTrendHpaPer3Hr = -2.2f; // Pre-front falling!
        [SerializeField] private Vector3 _windWorldMps = new Vector3(2.2f, 0f, -4.5f);
        [Range(0f, 1f)] [SerializeField] private float _cloudCover01 = 0.45f;
        [Range(0f, 1f)] [SerializeField] private float _rainIntensity01 = 0f;

        private TidalStage _tidalStage = TidalStage.Incoming;
        private WeatherFrontPhase _frontPhase = WeatherFrontPhase.PreFrontFalling;
        private float _solunarMultiplier = 1.25f;
        private float _lightIntensity01 = 0.65f;

        public float TimeOfDayHours => _timeOfDayHours;
        public float SurfaceWaterTempC => _surfaceWaterTempC;
        public float ThermoclineDepthM => _thermoclineDepthM;
        public float SalinityPPT => _salinityPPT;
        public float Turbidity01 => _turbidity01;
        public float BarometricHpa => _barometricHpa;
        public float BarometricTrendHpaPer3Hr => _barometricTrendHpaPer3Hr;
        public Vector3 WindWorldMps => _windWorldMps;
        public float CloudCover01 => _cloudCover01;
        public float RainIntensity01 => _rainIntensity01;
        public TidalStage CurrentTidalStage => _tidalStage;
        public WeatherFrontPhase FrontPhase => _frontPhase;
        public float SolunarActivityMultiplier => _solunarMultiplier;
        public float LightIntensity01 => _lightIntensity01;

        public float SunElevationDeg
        {
            get
            {
                // Smooth solar elevation peaking at 12:00
                float hourAngle = (_timeOfDayHours - 6f) / 12f * Mathf.PI;
                return Mathf.Sin(hourAngle) * 75f;
            }
        }

        public void ConfigureForMap(float lat, float lon, float baseTempC, float salinityPPT)
        {
            _latitudeDeg = lat;
            _longitudeDeg = lon;
            _surfaceWaterTempC = baseTempC;
            _deepWaterTempC = Mathf.Max(3.5f, baseTempC - 9.5f);
            _thermoclineDepthM = baseTempC > 22f ? 7.5f : baseTempC > 14f ? 10.5f : 16f;
            _salinityPPT = salinityPPT;
            _turbidity01 = salinityPPT > 30f ? 0.14f : salinityPPT > 2f ? 0.48f : 0.32f;
        }

        private void Update()
        {
            float dt = Time.deltaTime;
            _timeOfDayHours = (_timeOfDayHours + (dt * _timeScaleMinutesPerRealSec) / 60f) % 24f;

            EvaluateBarometricFront(dt);
            EvaluateTidesAndSolunar();
        }

        private void EvaluateBarometricFront(float dt)
        {
            // Smooth oscillating frontal wave
            float wave = Mathf.Sin(Time.time * 0.008f);
            _barometricTrendHpaPer3Hr = Mathf.Lerp(_barometricTrendHpaPer3Hr, wave * 2.8f, dt * 0.05f);
            _barometricHpa = Mathf.Clamp(_barometricHpa + _barometricTrendHpaPer3Hr * 0.002f * dt, 988f, 1034f);

            if (_barometricTrendHpaPer3Hr <= -1.8f)
            {
                _frontPhase = WeatherFrontPhase.PreFrontFalling;
                _cloudCover01 = Mathf.Lerp(_cloudCover01, 0.72f, dt * 0.1f);
                _rainIntensity01 = Mathf.Lerp(_rainIntensity01, 0.15f, dt * 0.1f);
            }
            else if (_barometricHpa < 998f)
            {
                _frontPhase = WeatherFrontPhase.ActiveStormFront;
                _cloudCover01 = Mathf.Lerp(_cloudCover01, 0.95f, dt * 0.1f);
                _rainIntensity01 = Mathf.Lerp(_rainIntensity01, 0.75f, dt * 0.1f);
            }
            else if (_barometricTrendHpaPer3Hr > 1.5f)
            {
                _frontPhase = WeatherFrontPhase.PostFrontHighClear;
                _cloudCover01 = Mathf.Lerp(_cloudCover01, 0.12f, dt * 0.1f);
                _rainIntensity01 = Mathf.Lerp(_rainIntensity01, 0f, dt * 0.2f);
            }
            else
            {
                _frontPhase = WeatherFrontPhase.StableFair;
                _cloudCover01 = Mathf.Lerp(_cloudCover01, 0.35f, dt * 0.1f);
                _rainIntensity01 = Mathf.Lerp(_rainIntensity01, 0f, dt * 0.2f);
            }

            float rawSolar = Mathf.Clamp01(Mathf.Sin(Mathf.Max(0f, SunElevationDeg) * Mathf.Deg2Rad));
            _lightIntensity01 = rawSolar * (1f - _cloudCover01 * 0.62f);

            // Wind intensifies ahead of falling pressure fronts
            float targetWindSpeed = _frontPhase == WeatherFrontPhase.PreFrontFalling ? 7.8f
                : _frontPhase == WeatherFrontPhase.ActiveStormFront ? 11.2f
                : 3.4f;
            Vector3 desiredWind = new Vector3(Mathf.Sin(Time.time * 0.02f), 0f, -1f).normalized * targetWindSpeed;
            _windWorldMps = Vector3.Lerp(_windWorldMps, desiredWind, dt * 0.1f);
        }

        private void EvaluateTidesAndSolunar()
        {
            // Semi-diurnal tidal cycle (~12.42 hours)
            float tidePhase = (_timeOfDayHours / 12.42f) * Mathf.PI * 2f;
            float tideVel = Mathf.Cos(tidePhase);
            if (Mathf.Abs(tideVel) < 0.18f)
                _tidalStage = Mathf.Sin(tidePhase) >= 0f ? TidalStage.SlackHigh : TidalStage.SlackLow;
            else
                _tidalStage = tideVel > 0f ? TidalStage.Incoming : TidalStage.Outgoing;

            // Solunar Major (~2h lunar transit/underfoot) & Minor periods
            float lunarTransitHour = (_lunarDay0To29 / 29.53f * 24f) % 24f;
            float distToMajor1 = AngularHourDiff(_timeOfDayHours, lunarTransitHour);
            float distToMajor2 = AngularHourDiff(_timeOfDayHours, (lunarTransitHour + 12f) % 24f);
            float distToMinor1 = AngularHourDiff(_timeOfDayHours, (lunarTransitHour + 6f) % 24f);
            float distToMinor2 = AngularHourDiff(_timeOfDayHours, (lunarTransitHour + 18f) % 24f);

            float majorBoost = (distToMajor1 < 1.1f || distToMajor2 < 1.1f) ? 0.35f : 0f;
            float minorBoost = (distToMinor1 < 0.7f || distToMinor2 < 0.7f) ? 0.18f : 0f;
            // Dawn/dusk crepuscular overlap bonus
            float crepuscular = (Mathf.Abs(_timeOfDayHours - 6.0f) < 1.3f || Mathf.Abs(_timeOfDayHours - 18.0f) < 1.3f) ? 0.25f : 0f;

            _solunarMultiplier = 1.0f + majorBoost + minorBoost + crepuscular;
        }

        /// <summary>3D water column temperature with sharp summer Thermocline transition.</summary>
        public float SampleWaterTempC(float depthMeters)
        {
            float d = Mathf.Max(0f, depthMeters);
            // Sigmoid thermocline profile around _thermoclineDepthM
            float t = 1f / (1f + Mathf.Exp(-(d - _thermoclineDepthM) * 0.95f));
            return Mathf.Lerp(_surfaceWaterTempC, _deepWaterTempC, t);
        }

        /// <summary>
        /// Dissolved Oxygen (mg/L) inversely tied to temperature, with realistic pre-dawn dip
        /// in vegetated lakes and lower oxygen below summer thermocline.
        /// </summary>
        public float SampleDissolvedOxygenMgL(float depthMeters)
        {
            float temp = SampleWaterTempC(depthMeters);
            // Saturated O2 drops as temperature rises (~11.3 mg/L at 10C -> ~7.5 mg/L at 30C)
            float satDO = Mathf.Lerp(12.2f, 7.2f, Mathf.Clamp01((temp - 4f) / 28f));

            // Pre-dawn dip around 04:30 - 06:00 from aquatic plant nighttime respiration
            float preDawnDip = Mathf.Exp(-Mathf.Pow(AngularHourDiff(_timeOfDayHours, 5.2f) / 1.8f, 2f)) * 1.4f;

            // Hypolimnion oxygen depletion below thermocline
            float deepDrop = depthMeters > _thermoclineDepthM ? Mathf.Clamp((depthMeters - _thermoclineDepthM) * 0.28f, 0f, 3.2f) : 0f;

            // Wind wave aeration boosts surface oxygen
            float windAeration = Mathf.Clamp(_windWorldMps.magnitude * 0.08f, 0f, 1.1f);
            return Mathf.Clamp(satDO - preDawnDip - deepDrop + windAeration, 1.8f, 14.0f);
        }

        /// <summary>2D Current Flow Map vector (m/s) modulated by tidal stage in estuaries/seas.</summary>
        public Vector2 SampleCurrentXZ(Vector3 worldPos)
        {
            float tideFactor = _salinityPPT > 0.5f
                ? (_tidalStage == TidalStage.Incoming ? 1.0f : _tidalStage == TidalStage.Outgoing ? -1.0f : 0.15f)
                : 0.75f; // Constant river base flow for freshwater

            float channelCurl = Mathf.Sin(worldPos.x * 0.025f + worldPos.z * 0.015f) * 0.25f;
            return new Vector2(0.55f * tideFactor, channelCurl * tideFactor);
        }

        /// <summary>
        /// Overall species activity multiplier integrating light/wind weather front, Solunar,
        /// tide movement, and swim-bladder pressure sensitivity.
        /// </summary>
        public float ComputeFeedingActivityMultiplier(FishSpeciesRecord species, float depthMeters)
        {
            float temp = SampleWaterTempC(depthMeters);
            float doMgL = SampleDissolvedOxygenMgL(depthMeters);

            // Habitat comfort score
            float tempComfort = (temp >= species.tempMinC && temp <= species.tempMaxC) ? 1.0f
                : Mathf.Clamp01(1f - Mathf.Min(Mathf.Abs(temp - species.tempMinC), Mathf.Abs(temp - species.tempMaxC)) * 0.12f);

            float doComfort = doMgL >= species.minDO ? 1.0f : Mathf.Clamp01(doMgL / Mathf.Max(0.5f, species.minDO));

            // Empirical front effect: overcast + pre-front wind boosts shallow predator feeding;
            // harsh post-front high-pressure sun drives fish into shade/deep cover.
            float frontMult = _frontPhase switch
            {
                WeatherFrontPhase.PreFrontFalling => 1.32f,
                WeatherFrontPhase.ActiveStormFront => 1.10f,
                WeatherFrontPhase.PostFrontHighClear => species.hasSwimBladder ? 0.74f : 0.96f,
                _ => 1.0f
            };

            // Tide movement boost for brackish / marine predators (Barramundi, Snook, Tarpon, GT)
            float tideMult = 1.0f;
            if (_salinityPPT > 0.5f)
            {
                tideMult = (_tidalStage == TidalStage.Incoming || _tidalStage == TidalStage.Outgoing) ? 1.28f : 0.72f;
            }

            return Mathf.Clamp(tempComfort * doComfort * frontMult * tideMult * _solunarMultiplier, 0.12f, 2.4f);
        }

        private static float AngularHourDiff(float a, float b)
        {
            float d = Mathf.Abs(a - b) % 24f;
            return d > 12f ? 24f - d : d;
        }
    }
}
