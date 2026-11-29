export const TENDER_MANAGER_ABI = [
  {
    "inputs": [
      {
        "internalType": "address",
        "name": "initialOwner",
        "type": "address"
      },
      {
        "internalType": "address",
        "name": "registryAddress",
        "type": "address"
      }
    ],
    "stateMutability": "nonpayable",
    "type": "constructor"
  },
  {
    "inputs": [
      {
        "internalType": "address",
        "name": "owner",
        "type": "address"
      }
    ],
    "name": "OwnableInvalidOwner",
    "type": "error"
  },
  {
    "inputs": [
      {
        "internalType": "address",
        "name": "account",
        "type": "address"
      }
    ],
    "name": "OwnableUnauthorizedAccount",
    "type": "error"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "uint256",
        "name": "tenderId",
        "type": "uint256"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "offreGagnanteId",
        "type": "uint256"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "nombreVotes",
        "type": "uint256"
      }
    ],
    "name": "AppelOffreCloture",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "uint256",
        "name": "tenderId",
        "type": "uint256"
      },
      {
        "indexed": false,
        "internalType": "string",
        "name": "cid",
        "type": "string"
      }
    ],
    "name": "AppelOffreCree",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "uint256",
        "name": "tenderId",
        "type": "uint256"
      },
      {
        "indexed": true,
        "internalType": "uint256",
        "name": "offerId",
        "type": "uint256"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "montant",
        "type": "uint256"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "delai",
        "type": "uint256"
      }
    ],
    "name": "OffreRevelee",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "uint256",
        "name": "tenderId",
        "type": "uint256"
      },
      {
        "indexed": true,
        "internalType": "uint256",
        "name": "offerId",
        "type": "uint256"
      },
      {
        "indexed": true,
        "internalType": "address",
        "name": "entreprise",
        "type": "address"
      },
      {
        "indexed": false,
        "internalType": "bytes32",
        "name": "commitment",
        "type": "bytes32"
      }
    ],
    "name": "OffreSoumise",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "address",
        "name": "previousOwner",
        "type": "address"
      },
      {
        "indexed": true,
        "internalType": "address",
        "name": "newOwner",
        "type": "address"
      }
    ],
    "name": "OwnershipTransferred",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "uint256",
        "name": "tenderId",
        "type": "uint256"
      },
      {
        "indexed": false,
        "internalType": "enum TenderManager.Etat",
        "name": "nouvelEtat",
        "type": "uint8"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "dateDebutPhase",
        "type": "uint256"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "dateFinPhase",
        "type": "uint256"
      }
    ],
    "name": "PhaseChanged",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "uint256",
        "name": "tenderId",
        "type": "uint256"
      },
      {
        "indexed": false,
        "internalType": "enum TenderManager.Etat",
        "name": "nouvelEtat",
        "type": "uint8"
      }
    ],
    "name": "PhaseChangee",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "uint256",
        "name": "tenderId",
        "type": "uint256"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "numeroSession",
        "type": "uint256"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "nombreVotesEngages",
        "type": "uint256"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "quorumRequis",
        "type": "uint256"
      }
    ],
    "name": "QuorumNotReached",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "uint256",
        "name": "tenderId",
        "type": "uint256"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "numeroSession",
        "type": "uint256"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "nombreVotesEngages",
        "type": "uint256"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "quorumRequis",
        "type": "uint256"
      }
    ],
    "name": "QuorumReached",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "uint256",
        "name": "tenderId",
        "type": "uint256"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "dureeDeuxiemeSession",
        "type": "uint256"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "quorumRequis",
        "type": "uint256"
      }
    ],
    "name": "SecondSessionScheduled",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "uint256",
        "name": "tenderId",
        "type": "uint256"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "deadlineVote",
        "type": "uint256"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "quorumRequis",
        "type": "uint256"
      }
    ],
    "name": "SecondSessionStarted",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "uint256",
        "name": "tenderId",
        "type": "uint256"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "offreGagnanteId",
        "type": "uint256"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "nombreVotesReveles",
        "type": "uint256"
      }
    ],
    "name": "TenderClosed",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "uint256",
        "name": "tenderId",
        "type": "uint256"
      },
      {
        "indexed": true,
        "internalType": "address",
        "name": "membre",
        "type": "address"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "nombreVotesEngages",
        "type": "uint256"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "quorumRequis",
        "type": "uint256"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "numeroSession",
        "type": "uint256"
      }
    ],
    "name": "VoteCommitted",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "uint256",
        "name": "tenderId",
        "type": "uint256"
      },
      {
        "indexed": true,
        "internalType": "address",
        "name": "membre",
        "type": "address"
      }
    ],
    "name": "VoteEngage",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "uint256",
        "name": "tenderId",
        "type": "uint256"
      },
      {
        "indexed": true,
        "internalType": "address",
        "name": "membre",
        "type": "address"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "offerId",
        "type": "uint256"
      }
    ],
    "name": "VoteRevealed",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "uint256",
        "name": "tenderId",
        "type": "uint256"
      },
      {
        "indexed": true,
        "internalType": "address",
        "name": "membre",
        "type": "address"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "offerId",
        "type": "uint256"
      }
    ],
    "name": "VoteRevele",
    "type": "event"
  },
  {
    "inputs": [],
    "name": "DELAI_AUTO_DEUXIEME_SESSION",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "DUREE_DEUXIEME_SESSION_DEFAUT",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      },
      {
        "internalType": "address",
        "name": "",
        "type": "address"
      }
    ],
    "name": "aEngageVote",
    "outputs": [
      {
        "internalType": "bool",
        "name": "",
        "type": "bool"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      },
      {
        "internalType": "address",
        "name": "",
        "type": "address"
      }
    ],
    "name": "aReveleVote",
    "outputs": [
      {
        "internalType": "bool",
        "name": "",
        "type": "bool"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      },
      {
        "internalType": "address",
        "name": "",
        "type": "address"
      }
    ],
    "name": "aSoumis",
    "outputs": [
      {
        "internalType": "bool",
        "name": "",
        "type": "bool"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "tenderId",
        "type": "uint256"
      }
    ],
    "name": "avancerPhase",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "string",
        "name": "cid",
        "type": "string"
      },
      {
        "internalType": "uint256",
        "name": "dureeSoumission",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "dureeRevelationOffres",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "dureeEngagementVotes",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "dureeRevelationVotes",
        "type": "uint256"
      }
    ],
    "name": "creerAppelOffre",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      },
      {
        "internalType": "address",
        "name": "",
        "type": "address"
      }
    ],
    "name": "engagementsVotes",
    "outputs": [
      {
        "internalType": "bytes32",
        "name": "",
        "type": "bytes32"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "tenderId",
        "type": "uint256"
      },
      {
        "internalType": "bytes32",
        "name": "commitment",
        "type": "bytes32"
      }
    ],
    "name": "engagerVote",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "tenderId",
        "type": "uint256"
      }
    ],
    "name": "getAppelOffre",
    "outputs": [
      {
        "components": [
          {
            "internalType": "uint256",
            "name": "id",
            "type": "uint256"
          },
          {
            "internalType": "string",
            "name": "cidCahierDesCharges",
            "type": "string"
          },
          {
            "internalType": "uint256",
            "name": "dateDebutPhase",
            "type": "uint256"
          },
          {
            "internalType": "uint256",
            "name": "dateFinSoumission",
            "type": "uint256"
          },
          {
            "internalType": "uint256",
            "name": "dateFinRevelationOffres",
            "type": "uint256"
          },
          {
            "internalType": "uint256",
            "name": "dateFinEngagementVotes",
            "type": "uint256"
          },
          {
            "internalType": "uint256",
            "name": "dateFinRevelationVotes",
            "type": "uint256"
          },
          {
            "internalType": "uint256",
            "name": "dureeRevelationOffres",
            "type": "uint256"
          },
          {
            "internalType": "uint256",
            "name": "dureeEngagementVotes",
            "type": "uint256"
          },
          {
            "internalType": "uint256",
            "name": "dureeRevelationVotes",
            "type": "uint256"
          },
          {
            "internalType": "uint256",
            "name": "dureeDeuxiemeSession",
            "type": "uint256"
          },
          {
            "internalType": "enum TenderManager.Etat",
            "name": "etat",
            "type": "uint8"
          },
          {
            "internalType": "uint256",
            "name": "nombreOffres",
            "type": "uint256"
          },
          {
            "internalType": "uint256",
            "name": "totalMembres",
            "type": "uint256"
          },
          {
            "internalType": "uint256",
            "name": "quorumRequis",
            "type": "uint256"
          },
          {
            "internalType": "uint256",
            "name": "nombreVotesEngages",
            "type": "uint256"
          },
          {
            "internalType": "uint256",
            "name": "votesSessionCourante",
            "type": "uint256"
          },
          {
            "internalType": "uint256",
            "name": "nombreVotesReveles",
            "type": "uint256"
          },
          {
            "internalType": "uint256",
            "name": "numeroSession",
            "type": "uint256"
          },
          {
            "internalType": "uint256",
            "name": "offreGagnanteId",
            "type": "uint256"
          },
          {
            "internalType": "bool",
            "name": "estCloture",
            "type": "bool"
          }
        ],
        "internalType": "struct TenderManager.AppelOffre",
        "name": "",
        "type": "tuple"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "tenderId",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "offerId",
        "type": "uint256"
      }
    ],
    "name": "getOffre",
    "outputs": [
      {
        "components": [
          {
            "internalType": "uint256",
            "name": "id",
            "type": "uint256"
          },
          {
            "internalType": "address",
            "name": "entreprise",
            "type": "address"
          },
          {
            "internalType": "bytes32",
            "name": "commitment",
            "type": "bytes32"
          },
          {
            "internalType": "bytes32",
            "name": "hashDocument",
            "type": "bytes32"
          },
          {
            "internalType": "string",
            "name": "cidDocument",
            "type": "string"
          },
          {
            "internalType": "uint256",
            "name": "montant",
            "type": "uint256"
          },
          {
            "internalType": "uint256",
            "name": "delai",
            "type": "uint256"
          },
          {
            "internalType": "uint256",
            "name": "nombreVotes",
            "type": "uint256"
          },
          {
            "internalType": "bool",
            "name": "estRevelee",
            "type": "bool"
          }
        ],
        "internalType": "struct TenderManager.Offre",
        "name": "",
        "type": "tuple"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      },
      {
        "internalType": "address",
        "name": "",
        "type": "address"
      }
    ],
    "name": "juryAutorisePourAppel",
    "outputs": [
      {
        "internalType": "bool",
        "name": "",
        "type": "bool"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "tenderId",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "nouvelleDuree",
        "type": "uint256"
      }
    ],
    "name": "modifierDureeDeuxiemeSession",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "owner",
    "outputs": [
      {
        "internalType": "address",
        "name": "",
        "type": "address"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "tenderId",
        "type": "uint256"
      }
    ],
    "name": "peutAvancerPhase",
    "outputs": [
      {
        "internalType": "bool",
        "name": "possible",
        "type": "bool"
      },
      {
        "internalType": "string",
        "name": "raison",
        "type": "string"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "prochainAppelOffreId",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "tenderId",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "dureeSecondes",
        "type": "uint256"
      }
    ],
    "name": "programmerDeuxiemeSession",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "registry",
    "outputs": [
      {
        "internalType": "contract IRegistry",
        "name": "",
        "type": "address"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "renounceOwnership",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "tenderId",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "offerId",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "montant",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "delai",
        "type": "uint256"
      },
      {
        "internalType": "bytes32",
        "name": "salt",
        "type": "bytes32"
      }
    ],
    "name": "revelerOffre",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "tenderId",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "offerId",
        "type": "uint256"
      },
      {
        "internalType": "bytes32",
        "name": "salt",
        "type": "bytes32"
      }
    ],
    "name": "revelerVote",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "tenderId",
        "type": "uint256"
      },
      {
        "internalType": "bytes32",
        "name": "commitment",
        "type": "bytes32"
      },
      {
        "internalType": "bytes32",
        "name": "hashDocument",
        "type": "bytes32"
      },
      {
        "internalType": "string",
        "name": "cidDocument",
        "type": "string"
      }
    ],
    "name": "soumettreOffre",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "address",
        "name": "newOwner",
        "type": "address"
      }
    ],
    "name": "transferOwnership",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  }
] as const;
