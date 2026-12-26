using System;
using System.Collections.Generic;
using UnityEngine;

namespace AbyssalHorizon.Ecosystem
{
    public enum RareMorphType
    {
        Normal,
        Albino,
        Melanistic,
        Xanthic,
        LegendaryScarred
    }

    [Serializable]
    public struct RareMorphChances
    {
        public float albino;
        public float melanistic;
        public float xanthic;
    }

    [Serializable]
    public struct FishSensoryWeights
    {
        public float vision;
        public float lateralLine;
        public float olfaction;
    }

    [Serializable]
    public class FishSpeciesRecord
    {
        public string id;
        public string scientificName;
        public string commonNameEN;
        public string commonNameVI;
        public string habitat;
        public string[] biomes;
        public float tempMinC;
        public float tempMaxC;
        public float minDO;
        public float depthMinM;
        public float depthMaxM;
        public float salinityMinPPT;
        public float salinityMaxPPT;
        public bool hasSwimBladder;
        public float maxIGFAWeightKg;
        public float naturalMaxWeightKg;
        public float allometryA;
        public float allometryB;
        public RareMorphChances rareMorphs;
        public FishSensoryWeights sensory;
        public string[] preferredLures;
        public string fightArchetype;
        public string igfaNote;

        public bool SupportsBiome(string biomeId)
        {
            if (biomes == null) return false;
            for (int i = 0; i < biomes.Length; i++)
                if (string.Equals(biomes[i], biomeId, StringComparison.OrdinalIgnoreCase))
                    return true;
            return false;
        }

        public bool PrefersLure(string lureTypeName)
        {
            if (preferredLures == null) return false;
            for (int i = 0; i < preferredLures.Length; i++)
                if (string.Equals(preferredLures[i], lureTypeName, StringComparison.OrdinalIgnoreCase))
                    return true;
            return false;
        }

        /// <summary>Computes biological length (cm) from weight (kg) via allometry W_g = a * L_cm^b.</summary>
        public float EstimateLengthCm(float weightKg)
        {
            float wGrams = Mathf.Max(10f, weightKg * 1000f);
            float a = Mathf.Max(0.001f, allometryA);
            float b = Mathf.Clamp(allometryB, 2.5f, 3.5f);
            return Mathf.Pow(wGrams / a, 1f / b);
        }

        public RareMorphType RollMorph()
        {
            float r = UnityEngine.Random.value;
            if (r < rareMorphs.albino) return RareMorphType.Albino;
            if (r < rareMorphs.albino + rareMorphs.melanistic) return RareMorphType.Melanistic;
            if (r < rareMorphs.albino + rareMorphs.melanistic + rareMorphs.xanthic) return RareMorphType.Xanthic;
            if (r > 0.996f) return RareMorphType.LegendaryScarred;
            return RareMorphType.Normal;
        }
    }

    [Serializable]
    internal class FishSpeciesDatabaseWrapper
    {
        public string schemaVersion;
        public int totalSpecies;
        public FishSpeciesRecord[] species;
    }

    /// <summary>
    /// Data-driven Species Database loading all 250+ IGFA-calibrated fish records from JSON.
    /// </summary>
    public sealed class FishSpeciesDatabase
    {
        private readonly List<FishSpeciesRecord> _all = new List<FishSpeciesRecord>();
        private readonly Dictionary<string, FishSpeciesRecord> _byId = new Dictionary<string, FishSpeciesRecord>();

        public IReadOnlyList<FishSpeciesRecord> AllSpecies => _all;
        public int Count => _all.Count;

        public void LoadFromResources(string resourcePath = "Data/fish_species_250")
        {
            _all.Clear();
            _byId.Clear();

            TextAsset asset = Resources.Load<TextAsset>(resourcePath);
            if (asset == null)
            {
                Debug.LogWarning($"[FishSpeciesDatabase] Missing Resources/{resourcePath}.json — using fallback starter.");
                return;
            }
            LoadFromJson(asset.text);
        }

        public void LoadFromJson(string json)
        {
            _all.Clear();
            _byId.Clear();

            var wrapper = JsonUtility.FromJson<FishSpeciesDatabaseWrapper>(json);
            if (wrapper?.species == null) return;

            for (int i = 0; i < wrapper.species.Length; i++)
            {
                var sp = wrapper.species[i];
                if (sp == null || string.IsNullOrEmpty(sp.id)) continue;
                _all.Add(sp);
                _byId[sp.id] = sp;
            }
        }

        public FishSpeciesRecord GetById(string id) => _byId.TryGetValue(id, out var sp) ? sp : null;

        public List<FishSpeciesRecord> GetSpeciesForBiome(string biomeId)
        {
            var result = new List<FishSpeciesRecord>();
            for (int i = 0; i < _all.Count; i++)
            {
                if (_all[i].SupportsBiome(biomeId))
                    result.Add(_all[i]);
            }
            return result;
        }
    }
}
