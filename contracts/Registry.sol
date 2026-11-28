
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "@openzeppelin/contracts/access/Ownable.sol";

contract Registry is Ownable {

    mapping(address => bool) public isCompany;

    // Racine Merkle contenant les engagements des membres du jury.
    uint256 public juryRoot;

    event CompanyRegistered(address indexed company);
    event CompanyRevoked(address indexed company);

    event JuryRootUpdated(
        uint256 oldRoot,
        uint256 newRoot
    );

    constructor(address initialOwner)
        Ownable(initialOwner)
    {}

    // Ajouter une entreprise autorisée.
    function registerCompany(address company)
        external
        onlyOwner
    {
        require(company != address(0), "Invalid address");
        require(!isCompany[company], "Already registered");

        isCompany[company] = true;

        emit CompanyRegistered(company);
    }

    // Retirer une entreprise.
    function revokeCompany(address company)
        external
        onlyOwner
    {
        require(isCompany[company], "Not registered");

        isCompany[company] = false;

        emit CompanyRevoked(company);
    }

    // Mettre a jour la racine Merkle du jury.
    function setJuryRoot(uint256 newRoot)
        external
        onlyOwner
    {
        require(newRoot != 0, "Invalid root");

        uint256 oldRoot = juryRoot;
        juryRoot = newRoot;

        emit JuryRootUpdated(oldRoot, newRoot);
    }
}
