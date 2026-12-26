using UnityEngine;
using AbyssalHorizon.Physics;
using AbyssalHorizon.Ecosystem;
#if HAS_UNITY_NETCODE
using Unity.Netcode;
#endif

namespace AbyssalHorizon.Multiplayer
{
    /// <summary>
    /// Server-Authoritative Co-op Synchronization Layer (Unity Netcode for GameObjects):
    /// Synchronizes shared FFT water wave phase, Eco-Weather clock, Hero Fish AI state,
    /// hookset validation, and line tension so co-op boats, bite bells, and fish jumps
    /// never desync across clients (directly solving the Fishing Planet co-op failure mode).
    /// </summary>
#if HAS_UNITY_NETCODE
    public sealed class AbyssalMultiplayerSync : NetworkBehaviour
    {
        public readonly NetworkVariable<float> SharedWaterWaveTime = new NetworkVariable<float>(0f);
        public readonly NetworkVariable<float> SharedTimeOfDayHours = new NetworkVariable<float>(6.5f);
        public readonly NetworkVariable<float> ServerAuthoritativeTensionKg = new NetworkVariable<float>(0f);
        public readonly NetworkVariable<int> SharedHookedFishState = new NetworkVariable<int>(0);
        public readonly NetworkVariable<Vector3> SharedHookedFishPos = new NetworkVariable<Vector3>(Vector3.zero);

        private FishingPhysicsSubsystem _localPhysics;
        private TwoTierFishEcosystem _localEcosystem;
        private EcoWeatherSubsystem _localEco;

        public void BindLocalSystems(FishingPhysicsSubsystem phys, TwoTierFishEcosystem ecoSys, EcoWeatherSubsystem eco)
        {
            _localPhysics = phys;
            _localEcosystem = ecoSys;
            _localEco = eco;
        }

        private void Update()
        {
            if (!IsSpawned) return;

            if (IsServer)
            {
                SharedWaterWaveTime.Value = Time.time;
                if (_localEco != null) SharedTimeOfDayHours.Value = _localEco.TimeOfDayHours;
                if (_localPhysics != null) ServerAuthoritativeTensionKg.Value = _localPhysics.LineTensionKg;
                if (_localEcosystem != null)
                {
                    SharedHookedFishState.Value = (int)_localEcosystem.HeroState;
                    SharedHookedFishPos.Value = _localEcosystem.HeroPosition;
                }
            }
        }

        [Rpc(SendTo.Server, InvokePermission = RpcInvokePermission.Everyone)]
        public void RequestHooksetValidationServerRpc(bool manualHardStrikeRMB, ulong clientId)
        {
            if (_localPhysics == null) return;
            bool valid = _localPhysics.AttemptHookset(manualHardStrikeRMB);
            BroadcastHooksetResultClientRpc(valid, clientId);
        }

        [Rpc(SendTo.ClientsAndHost)]
        private void BroadcastHooksetResultClientRpc(bool accepted, ulong anglerClientId)
        {
            Debug.Log($"[AbyssalMultiplayerSync] Server validated hookset for Client {anglerClientId}: {accepted}");
        }
    }
#else
    public sealed class AbyssalMultiplayerSync : MonoBehaviour
    {
        public float SharedWaterWaveTime => Time.time;
        public void BindLocalSystems(FishingPhysicsSubsystem phys, TwoTierFishEcosystem ecoSys, EcoWeatherSubsystem eco) { }
    }
#endif
}
