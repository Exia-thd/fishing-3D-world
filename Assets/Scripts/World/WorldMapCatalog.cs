using System;
using System.Collections.Generic;
using UnityEngine;

namespace AbyssalHorizon.World
{
    [Serializable]
    public class MapManifestRecord
    {
        public string MapID;
        public string BiomeID;
        public string Region;
        public string DisplayNameVI;
        public string DisplayNameEN;
        public string Country;
        public float Lat;
        public float Lon;
        public float ElevationRangeMeters;
        public float ZScaleUE5;
        public float SalinityPPT;
        public float BaseWaterTempC;
        public Color WaterTint;
        public string PrimaryStyle;
        public string CopernicusAttribution;
    }

    public struct MasterBiomeProfile
    {
        public string BiomeID;
        public string DisplayName;
        public Color TerrainBankColor;
        public Color RockColor;
        public Color FoliageColor;
        public Color SkyHorizonColor;
        public float RockDensity;
        public float TreeDensity;
        public float LilyPadDensity;
        public float MaxWaterDepthM;
    }

    /// <summary>
    /// Loads the 100 real-world fishing locations from Resources/Data/100_maps_manifest.csv
    /// and maps each to one of the 12 Master Biome Archetypes.
    /// </summary>
    public sealed class WorldMapCatalog
    {
        private readonly List<MapManifestRecord> _maps = new List<MapManifestRecord>();
        private readonly Dictionary<string, MasterBiomeProfile> _biomes = new Dictionary<string, MasterBiomeProfile>();

        public IReadOnlyList<MapManifestRecord> AllMaps => _maps;
        public IReadOnlyDictionary<string, MasterBiomeProfile> Biomes => _biomes;

        public WorldMapCatalog()
        {
            Register12MasterBiomes();
        }

        public void LoadFromResources(string resourcePath = "Data/100_maps_manifest")
        {
            _maps.Clear();
            TextAsset csv = Resources.Load<TextAsset>(resourcePath);
            if (csv == null)
            {
                Debug.LogWarning($"[WorldMapCatalog] Missing Resources/{resourcePath}.csv");
                return;
            }
            ParseCsv(csv.text);
        }

        public void ParseCsv(string csvText)
        {
            _maps.Clear();
            string[] lines = csvText.Split(new[] { '\r', '\n' }, StringSplitOptions.RemoveEmptyEntries);
            for (int i = 1; i < lines.Length; i++)
            {
                var cols = SplitCsvLine(lines[i]);
                if (cols.Count < 15) continue;

                ColorUtility.TryParseHtmlString(cols[12], out Color waterColor);
                _maps.Add(new MapManifestRecord
                {
                    MapID = cols[0],
                    BiomeID = cols[1],
                    Region = cols[2],
                    DisplayNameVI = cols[3],
                    DisplayNameEN = cols[4],
                    Country = cols[5],
                    Lat = ParseFloat(cols[6]),
                    Lon = ParseFloat(cols[7]),
                    ElevationRangeMeters = ParseFloat(cols[8]),
                    ZScaleUE5 = ParseFloat(cols[9]),
                    SalinityPPT = ParseFloat(cols[10]),
                    BaseWaterTempC = ParseFloat(cols[11]),
                    WaterTint = waterColor.a > 0f ? waterColor : new Color(0.18f, 0.42f, 0.48f),
                    PrimaryStyle = cols[13],
                    CopernicusAttribution = cols[14]
                });
            }
        }

        public MasterBiomeProfile GetBiomeProfile(string biomeId)
        {
            return _biomes.TryGetValue(biomeId, out var p) ? p : _biomes["SEAsiaMekong"];
        }

        private void Register12MasterBiomes()
        {
            AddBiome("SEAsiaMekong", "Đồng Bằng Sông & Kênh Rạch ĐNÁ", new Color(0.36f, 0.31f, 0.20f), new Color(0.38f, 0.36f, 0.33f), new Color(0.18f, 0.42f, 0.16f), new Color(0.75f, 0.85f, 0.88f), 0.55f, 0.85f, 0.90f, 14f);
            AddBiome("AmazonCongo", "Rừng Mưa Nhiệt Đới Amazon & Congo", new Color(0.28f, 0.24f, 0.16f), new Color(0.32f, 0.31f, 0.28f), new Color(0.12f, 0.36f, 0.14f), new Color(0.70f, 0.82f, 0.78f), 0.45f, 1.0f, 0.85f, 18f);
            AddBiome("MangroveEstuary", "Rừng Ngập Mặn & Cửa Sông Nước Lợ", new Color(0.32f, 0.29f, 0.22f), new Color(0.40f, 0.39f, 0.35f), new Color(0.16f, 0.38f, 0.20f), new Color(0.72f, 0.84f, 0.90f), 0.35f, 0.90f, 0.40f, 12f);
            AddBiome("TropicalCoralReef", "Rạn San Hô & Đảo Đá Vôi Nhiệt Đới", new Color(0.84f, 0.78f, 0.62f), new Color(0.50f, 0.52f, 0.50f), new Color(0.22f, 0.48f, 0.20f), new Color(0.68f, 0.88f, 0.98f), 0.90f, 0.50f, 0.0f, 22f);
            AddBiome("NorthAmericaTemperate", "Hồ & Sông Ôn Đới Bắc Mỹ", new Color(0.34f, 0.36f, 0.24f), new Color(0.46f, 0.45f, 0.42f), new Color(0.22f, 0.40f, 0.18f), new Color(0.72f, 0.82f, 0.92f), 0.65f, 0.80f, 0.65f, 16f);
            AddBiome("AlpineMountainStream", "Suối Núi Cao & Thung Lũng Đá (Alpine)", new Color(0.42f, 0.43f, 0.38f), new Color(0.52f, 0.54f, 0.56f), new Color(0.16f, 0.34f, 0.20f), new Color(0.76f, 0.86f, 0.96f), 1.0f, 0.70f, 0.0f, 11f);
            AddBiome("EuropeanCarpRiver", "Hồ Rừng Bạch Dương & Sông Lớn Châu Âu", new Color(0.32f, 0.38f, 0.22f), new Color(0.45f, 0.45f, 0.42f), new Color(0.28f, 0.46f, 0.20f), new Color(0.74f, 0.82f, 0.88f), 0.40f, 0.75f, 0.70f, 14f);
            AddBiome("NordicFjord", "Vịnh Hẹp Bắc Âu & Biển Lạnh (Fjord)", new Color(0.34f, 0.36f, 0.38f), new Color(0.35f, 0.38f, 0.42f), new Color(0.14f, 0.28f, 0.20f), new Color(0.64f, 0.74f, 0.84f), 1.0f, 0.45f, 0.0f, 24f);
            AddBiome("ArcticIceTundra", "Hồ Đóng Băng & Lãnh Nguyên Bắc Cực", new Color(0.84f, 0.88f, 0.92f), new Color(0.52f, 0.56f, 0.62f), new Color(0.22f, 0.34f, 0.30f), new Color(0.78f, 0.86f, 0.94f), 0.70f, 0.30f, 0.0f, 20f);
            AddBiome("SurfAndRock", "Bờ Biển Sóng Lớn & Ghềnh Đá (Surf & Rock)", new Color(0.78f, 0.72f, 0.56f), new Color(0.42f, 0.42f, 0.44f), new Color(0.26f, 0.42f, 0.22f), new Color(0.70f, 0.84f, 0.94f), 0.95f, 0.25f, 0.0f, 18f);
            AddBiome("OffshorePelagic", "Đại Dương Khơi & Rãnh Biển Sâu", new Color(0.30f, 0.34f, 0.38f), new Color(0.35f, 0.38f, 0.40f), new Color(0.20f, 0.35f, 0.22f), new Color(0.58f, 0.78f, 0.96f), 0.20f, 0.0f, 0.0f, 26f);
            AddBiome("UrbanHarbor", "Đô Thị Cảng Biển & Hồ Nhân Tạo", new Color(0.44f, 0.45f, 0.46f), new Color(0.48f, 0.48f, 0.50f), new Color(0.24f, 0.40f, 0.24f), new Color(0.66f, 0.74f, 0.82f), 0.50f, 0.20f, 0.10f, 15f);
        }

        private void AddBiome(string id, string name, Color bank, Color rock, Color foliage, Color sky, float rockD, float treeD, float lilyD, float maxDepth)
        {
            _biomes[id] = new MasterBiomeProfile
            {
                BiomeID = id,
                DisplayName = name,
                TerrainBankColor = bank,
                RockColor = rock,
                FoliageColor = foliage,
                SkyHorizonColor = sky,
                RockDensity = rockD,
                TreeDensity = treeD,
                LilyPadDensity = lilyD,
                MaxWaterDepthM = maxDepth
            };
        }

        private static List<string> SplitCsvLine(string line)
        {
            var result = new List<string>();
            bool inQuotes = false;
            var sb = new System.Text.StringBuilder();
            for (int i = 0; i < line.Length; i++)
            {
                char c = line[i];
                if (c == '"')
                {
                    if (inQuotes && i + 1 < line.Length && line[i + 1] == '"') { sb.Append('"'); i++; }
                    else inQuotes = !inQuotes;
                }
                else if (c == ',' && !inQuotes)
                {
                    result.Add(sb.ToString());
                    sb.Clear();
                }
                else sb.Append(c);
            }
            result.Add(sb.ToString());
            return result;
        }

        private static float ParseFloat(string s)
        {
            return float.TryParse(s, System.Globalization.NumberStyles.Float, System.Globalization.CultureInfo.InvariantCulture, out float v) ? v : 0f;
        }
    }
}
