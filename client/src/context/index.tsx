import { createContext, useContext, ReactNode } from 'react';
import { useAddress, useContract, useMetamask, useContractWrite } from '@thirdweb-dev/react';
import { utils } from 'ethers';
import crowdfundingAbi from '../abi/crowdfunding.json';

type Campaign = {
  owner: string;
  title: string;
  description: string;
  target: string;
  deadline: number;
  amountCollected: string;
  image: string;
  pId: number;
}

type CampaignForm = {
  title: string;
  description: string;
  target: string;
  deadline: string;
  image: string;
}

type DonatorInfo = {
  donators: string[];
  donations: string[];
  amountCollected: string;
}

type StateContextType = {
  address?: string;
  contract?: any;
  connect: () => Promise<any>;
  createCampaign: (form: CampaignForm) => Promise<void>;
  getCampaigns: () => Promise<Campaign[]>;
  getUserCampaigns: () => Promise<Campaign[]>;
  donate: (pId: number, amount: string) => Promise<any>;
  getDonators: (pId: number) => Promise<DonatorInfo>;
}

const StateContext = createContext({} as StateContextType);

export const StateContextProvider = ({ children }: { children: ReactNode }) => {
  const CONTRACT_ADDRESS = '0x7d4dF5dD7a946b24a826d328e3CE51d1FC654A08';
  // Pass the local ABI to avoid thirdweb metadata/bytecode fetch errors
  const { contract } = useContract(CONTRACT_ADDRESS, crowdfundingAbi as any);
  const { mutateAsync: createCampaign } = useContractWrite(contract, 'createCampaign');
  const address = useAddress();
  const connect = useMetamask();

  const publishCampaign = async (form: CampaignForm) => {
    try {
      // createCampaign comes from thirdweb's useContractWrite and returns a TransactionResponse
      const txResponse: any = await createCampaign({
        args: [
          address,
          form.title,
          form.description,
          utils.parseUnits(form.target, 18),
          // solidity block.timestamp is in seconds — pass seconds not milliseconds
          Math.floor(new Date(form.deadline).getTime() / 1000),
          form.image,
        ],
      });

      console.log('Create tx response:', txResponse);

      // wait for 1 confirmation (may take time depending on network)
      if (txResponse && typeof txResponse.wait === 'function') {
        const receipt = await txResponse.wait(1);
        console.log('Transaction mined:', receipt);
        return receipt;
      }

      // If it doesn't have wait(), return the raw response
      return txResponse;
    } catch (error) {
      console.log('Failed', error);
      throw error;
    }
  };

  const getCampaigns = async () => {
    try {
      console.log('Fetching campaigns...');
      console.log('Contract:', contract);
      // contract exposes `getCampaign()` (returns Campaign[])
      const campaigns = await contract?.call('getCampaign');
      console.log('Raw campaigns:', campaigns);

      const parsedCampaigns = campaigns?.map((campaign: any, i: number) => ({
        owner: campaign.owner,
        title: campaign.title,
        description: campaign.description,
        target: utils.formatEther(campaign.target.toString()),
        deadline: campaign.deadline.toNumber(),
        amountCollected: utils.formatEther(campaign.amountCollected.toString()),
        image: campaign.image,
        pId: i,
        id: i,
      })) || [];

      console.log('Parsed campaigns:', parsedCampaigns);
      return parsedCampaigns;
    } catch (error) {
      console.error('Error fetching campaigns:', error);
      return [];
    }
  };

  const getUserCampaigns = async () => {
    const allCampaigns = await getCampaigns();
    const filteredCampaigns = allCampaigns.filter((campaign) => 
      campaign.owner === address
    );

    return filteredCampaigns;
  };

  const donate = async (pId: number, amount: string) => {
    try {
      const data = await contract?.call('donateToCampaign', [pId], {
        value: utils.parseEther(amount)
      });
      return data;
    } catch (error) {
      console.error('Error donating to campaign:', error);
      throw error;
    }
  };

  const getDonators = async (pId: number) => {
    try {
      if (!contract) throw new Error("Contract not initialized");
      
      const donations = await contract.call('getDonators', [pId]);
      
      // Check if donations exists and has the expected structure
      if (!donations || !Array.isArray(donations[0])) {
        console.log('No donations found or invalid structure:', donations);
        return {
          donators: [],
          donations: [],
          amountCollected: '0'
        };
      }

      const numberOfDonations = donations[0].length;
      const parsedDonations = [];

      for(let i = 0; i < numberOfDonations; i++) {
        parsedDonations.push({
          donator: donations[0][i],
          donation: utils.formatEther(donations[1][i].toString())
        });
      }

      // Also fetch the updated campaign to get the latest amountCollected
      const campaigns = await getCampaigns();
      const updatedCampaign = campaigns.find(c => c.pId === pId);

      return {
        donators: donations[0],
        donations: parsedDonations.map(item => item.donation),
        amountCollected: updatedCampaign ? updatedCampaign.amountCollected : '0'
      };
    } catch (error) {
      console.error('Error getting donators:', error);
      return {
        donators: [],
        donations: [],
        amountCollected: '0'
      };
    }
  };

  return (
    <StateContext.Provider
      value={{
        address,
        contract,
        connect,
        createCampaign: publishCampaign,
        getCampaigns,
        getUserCampaigns,
        donate,
        getDonators,
      }}
    >
      {children}
    </StateContext.Provider>
  );
};

export const useStateContext = () => {
  const context = useContext(StateContext);
  if (!context) throw new Error('useStateContext must be used inside StateContextProvider');
  return context;
};