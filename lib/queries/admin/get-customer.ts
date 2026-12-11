export const GET_CUSTOMER = `
  #graphql
  query getCustomer($query: String!) {
    customers(first: 5, query: $query) {
      nodes {
        id
        displayName
        defaultEmailAddress {
          emailAddress
        }
      }
    }
  }
`;
