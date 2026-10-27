import { expect } from "chai";
import { network } from "hardhat";

const { ethers } = await network.create();

enum Status {
  RegisteringVoters,
  ProposalsRegistrationStarted,
  ProposalsRegistrationEnded,
  VotingSessionStarted,
  VotingSessionEnded,
  VotesTallied,
}

async function deployVoting() {
  const [owner, voter1, voter2, outsider] = await ethers.getSigners();

  const voting = await ethers.deployContract("Voting");
  await voting.waitForDeployment();

  return { voting, owner, voter1, voter2, outsider };
}

describe("Voting", function () {
  // test uniquement le deploy:
  describe("Deployment", function () {
    it("Check: status = RegisteringVoters", async function () {
      const { voting } = await deployVoting();

      expect(await voting.workflowStatus()).to.equal(Status.RegisteringVoters);
    });

    it("Check: winningProposalID = 0", async function () {
      const { voting } = await deployVoting();

      expect(await voting.winningProposalID()).to.equal(0n);
    });
  });

  // test uniquement l'enregistrement d'un voter:
  describe("Voter registration", function () {
    it("Emit : VoterRegistered", async function () {
      const { voting, voter1 } = await deployVoting();

      await expect(voting.addVoter(voter1.address))
        .to.emit(voting, "VoterRegistered")
        .withArgs(voter1.address);
    });

    it("Check: Voter registred", async function () {
      const { voting, voter1 } = await deployVoting();

      await voting.addVoter(voter1.address);

      const voter = await voting.connect(voter1).getVoter(voter1.address);

      expect(voter.isRegistered).to.equal(true);
      expect(voter.hasVoted).to.equal(false);
      expect(voter.votedProposalId).to.equal(0n);
    });
  });
});
