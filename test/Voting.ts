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

  // test complet
  describe("Complete workflow", function () {
    it("Check: Log at each step", async function () {
      const { voting, voter1 } = await deployVoting();
      console.log("Vote created");

      // -------------------------
      // REGISTER VOTER
      // -------------------------
      await expect(voting.addVoter(voter1.address))
        .to.emit(voting, "VoterRegistered")
        .withArgs(voter1.address);
      console.log("Emit: VoterRegistered event");

      // -------------------------
      // START PROPOSALS
      // -------------------------

      await expect(voting.startProposalsRegistering())
        .to.emit(voting, "WorkflowStatusChange")
        .withArgs(
          BigInt(Status.RegisteringVoters),
          BigInt(Status.ProposalsRegistrationStarted),
        );

      console.log(
        "-----> Emit: Status Changed: WorkflowStatusChange => ProposalsRegistrationStarted",
      );
      const genesisProposal = await voting.connect(voter1).getOneProposal(0);

      expect(genesisProposal.description).to.equal("GENESIS");
      console.log("Proposal 0 = GENESIS");

      // -------------------------
      // ADD PROPOSAL
      // -------------------------

      await expect(voting.connect(voter1).addProposal("My proposal"))
        .to.emit(voting, "ProposalRegistered")
        .withArgs(1n);

      console.log("Emit: ProposalRegistered event emitted");

      const proposal = await voting.connect(voter1).getOneProposal(1);
      expect(proposal.description).to.equal("My proposal");
      console.log("Proposal description OK");

      expect(proposal.voteCount).to.equal(0n);
      console.log("Proposal voteCount = 0");

      // -------------------------
      // END PROPOSALS
      // -------------------------

      await expect(voting.endProposalsRegistering())
        .to.emit(voting, "WorkflowStatusChange")
        .withArgs(
          BigInt(Status.ProposalsRegistrationStarted),
          BigInt(Status.ProposalsRegistrationEnded),
        );

      console.log(
        "-----> Emit: Status Changed: WorkflowStatusChange => ProposalsRegistrationEnded",
      );

      // -------------------------
      // START VOTING
      // -------------------------

      await expect(voting.startVotingSession())
        .to.emit(voting, "WorkflowStatusChange")
        .withArgs(
          BigInt(Status.ProposalsRegistrationEnded),
          BigInt(Status.VotingSessionStarted),
        );

      console.log(
        "-----> Emit: Status Changed: WorkflowStatusChange => VotingSessionStarted",
      );

      // -------------------------
      // VOTE
      // -------------------------

      await expect(voting.connect(voter1).setVote(1))
        .to.emit(voting, "Voted")
        .withArgs(voter1.address, 1n);
      console.log("Emit: Voted event");

      const voterAfterVote = await voting
        .connect(voter1)
        .getVoter(voter1.address);

      expect(voterAfterVote.hasVoted).to.equal(true);
      console.log("Voter hasVoted = true");

      expect(voterAfterVote.votedProposalId).to.equal(1n);
      console.log("Voter votedProposalId = 1");

      const proposalAfterVote = await voting.connect(voter1).getOneProposal(1);
      expect(proposalAfterVote.voteCount).to.equal(1n);
      console.log("Proposal voteCount = 1");

      // -------------------------
      // END VOTING
      // -------------------------

      await expect(voting.endVotingSession())
        .to.emit(voting, "WorkflowStatusChange")
        .withArgs(
          BigInt(Status.VotingSessionStarted),
          BigInt(Status.VotingSessionEnded),
        );

      console.log(
        "-----> Emit: Status Changed: WorkflowStatusChange => VotingSessionEnded",
      );

      // -------------------------
      // TALLY
      // -------------------------

      await expect(voting.tallyVotes())
        .to.emit(voting, "WorkflowStatusChange")
        .withArgs(
          BigInt(Status.VotingSessionEnded),
          BigInt(Status.VotesTallied),
        );

      console.log(
        "-----> Emit: Status Changed: WorkflowStatusChange => VotesTallied",
      );

      expect(await voting.winningProposalID()).to.equal(1n);
      console.log("Winning proposal ID = 1");

      const genesisAfterVote = await voting.connect(voter1).getOneProposal(0);
      expect(genesisAfterVote.voteCount).to.equal(0n);
      console.log("Proposal 0 voteCount = 0");
    });
  });

  describe("Reverts / basic security", function () {
    it("Check: reject an unregistered voter", async function () {
      const { voting, outsider } = await deployVoting();

      await voting.startProposalsRegistering();

      await expect(
        voting.connect(outsider).addProposal("Illegal proposal"),
      ).to.be.revertedWith("You're not a voter");
    });

    it("Check: reject a proposal before proposal registration starts", async function () {
      const { voting, voter1 } = await deployVoting();

      await voting.addVoter(voter1.address);

      await expect(
        voting.connect(voter1).addProposal("Too early"),
      ).to.be.revertedWith("Proposals are not allowed yet");
    });

    it("Check: reject an invalid proposal ID", async function () {
      const { voting, voter1 } = await deployVoting();

      await voting.addVoter(voter1.address);

      await voting.startProposalsRegistering();

      await voting.connect(voter1).addProposal("Proposal");

      await voting.endProposalsRegistering();
      await voting.startVotingSession();

      await expect(voting.connect(voter1).setVote(999)).to.be.revertedWith(
        "Proposal not found",
      );
    });

    it("Check: prevent a voter from voting twice", async function () {
      const { voting, voter1 } = await deployVoting();

      await voting.addVoter(voter1.address);

      await voting.startProposalsRegistering();

      await voting.connect(voter1).addProposal("Proposal");

      await voting.endProposalsRegistering();
      await voting.startVotingSession();

      await voting.connect(voter1).setVote(1);

      await expect(voting.connect(voter1).setVote(1)).to.be.revertedWith(
        "You have already voted",
      );
    });
  });
});
