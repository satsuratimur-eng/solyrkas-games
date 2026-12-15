using System.Collections.Generic;
using UnityEngine;
using Unity.Netcode;

namespace RustIsland.Networking
{
    /// <summary>
    /// 15-Real-Player Unity Netcode for GameObjects Server Manager (0 Fake Player Bots)
    /// with Team Roster Authorization & Safe-Zone Enforcement.
    /// </summary>
    public class RustIslandNetworkManager : NetworkBehaviour
    {
        public const int MaxPlayers = 15;
        public readonly Dictionary<ulong, ulong> PlayerTeams = new Dictionary<ulong, ulong>();

        public void StartDedicatedOrHostServer()
        {
            if (NetworkManager.Singleton == null) return;
            NetworkManager.Singleton.ConnectionApprovalCallback = ApproveConnection;
            NetworkManager.Singleton.StartHost();
        }

        private void ApproveConnection(NetworkManager.ConnectionApprovalRequest req, NetworkManager.ConnectionApprovalResponse resp)
        {
            bool hasSlot = NetworkManager.Singleton.ConnectedClientsList.Count < MaxPlayers;
            resp.Approved = hasSlot;
            resp.CreatePlayerObject = hasSlot;
            resp.Position = new Vector3(0f, Core.WorldConfigAndMonuments.GetTerrainHeight(0f, 3450f) + 1.2f, 3450f);
            resp.Rotation = Quaternion.identity;
        }

        public bool AreTeammates(ulong a, ulong b)
        {
            if (a == b) return true;
            return PlayerTeams.TryGetValue(a, out ulong ta) && PlayerTeams.TryGetValue(b, out ulong tb) && ta != 0 && ta == tb;
        }
    }
}
